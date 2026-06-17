// mcp/tools.js
// Tool definitions for the Talia Coffee Shop MCP server.
// Shared logic used by the remote HTTP MCP endpoint (routes/mcp.js).
// All tools are READ-ONLY (SELECT queries only).

import { z } from 'zod';
import pool from '../db.js';

const fmt = (n) => `$${parseFloat(n || 0).toFixed(2)}`;

/**
 * Registers all read-only database tools on the given McpServer instance.
 */
export function registerTools(server) {
  // ─── get_revenue_summary ────────────────────────────────────────────────
  server.registerTool(
    'get_revenue_summary',
    {
      description:
        'Get a revenue and order summary for the coffee shop. Optionally filter by date range. ' +
        'Returns total revenue, order count, average order value, and a breakdown by status. ' +
        'Cancelled orders are excluded from revenue totals by default.',
      inputSchema: {
        start_date: z.string().optional().describe('Start date (YYYY-MM-DD), inclusive. Omit for all-time.'),
        end_date:   z.string().optional().describe('End date (YYYY-MM-DD), inclusive. Omit for all-time.'),
      },
    },
    async ({ start_date, end_date }) => {
      const params = [];
      let dateFilter = '';
      if (start_date) { dateFilter += ' AND purchased_at >= ?'; params.push(`${start_date} 00:00:00`); }
      if (end_date)   { dateFilter += ' AND purchased_at <= ?'; params.push(`${end_date} 23:59:59`); }

      const [[totals]] = await pool.query(
        `SELECT
           COUNT(*) AS total_orders,
           COALESCE(SUM(CASE WHEN status != 'cancelled' THEN total_amount ELSE 0 END), 0) AS total_revenue,
           COALESCE(AVG(CASE WHEN status != 'cancelled' THEN total_amount ELSE NULL END), 0) AS avg_order_value,
           COALESCE(SUM(CASE WHEN status = 'cancelled' THEN total_amount ELSE 0 END), 0) AS cancelled_revenue
         FROM purchases WHERE 1=1 ${dateFilter}`,
        params
      );

      const [byStatus] = await pool.query(
        `SELECT status, COUNT(*) AS count, COALESCE(SUM(total_amount), 0) AS revenue
         FROM purchases WHERE 1=1 ${dateFilter}
         GROUP BY status ORDER BY count DESC`,
        params
      );

      const summary = {
        period: { start_date: start_date || 'all-time', end_date: end_date || 'today' },
        total_orders: totals.total_orders,
        total_revenue: fmt(totals.total_revenue),
        average_order_value: fmt(totals.avg_order_value),
        cancelled_revenue_excluded: fmt(totals.cancelled_revenue),
        breakdown_by_status: byStatus.map(r => ({ status: r.status, count: r.count, revenue: fmt(r.revenue) })),
      };

      return { content: [{ type: 'text', text: JSON.stringify(summary, null, 2) }] };
    }
  );

  // ─── list_orders ─────────────────────────────────────────────────────────
  server.registerTool(
    'list_orders',
    {
      description:
        'List purchase orders with optional filters. Returns order id, customer info, total, status, and date. ' +
        'Use this to browse recent orders, find pending/unfulfilled orders, or search by customer email.',
      inputSchema: {
        status: z.enum(['pending', 'confirmed', 'shipped', 'delivered', 'cancelled']).optional()
          .describe('Filter by order status'),
        customer_email: z.string().optional().describe('Filter by exact customer email'),
        start_date: z.string().optional().describe('Start date (YYYY-MM-DD), inclusive'),
        end_date: z.string().optional().describe('End date (YYYY-MM-DD), inclusive'),
        limit: z.number().int().min(1).max(100).default(20).describe('Max number of orders to return (default 20, max 100)'),
      },
    },
    async ({ status, customer_email, start_date, end_date, limit }) => {
      const params = [];
      let where = ' WHERE 1=1';
      if (status)         { where += ' AND status = ?'; params.push(status); }
      if (customer_email) { where += ' AND customer_email = ?'; params.push(customer_email); }
      if (start_date)     { where += ' AND purchased_at >= ?'; params.push(`${start_date} 00:00:00`); }
      if (end_date)       { where += ' AND purchased_at <= ?'; params.push(`${end_date} 23:59:59`); }

      params.push(limit ?? 20);

      const [rows] = await pool.query(
        `SELECT purchase_id, customer_name, customer_email, total_amount, status, purchased_at
         FROM purchases ${where}
         ORDER BY purchased_at DESC LIMIT ?`,
        params
      );

      const orders = rows.map(r => ({
        order_id: r.purchase_id,
        customer: r.customer_name,
        email: r.customer_email,
        total: fmt(r.total_amount),
        status: r.status,
        date: r.purchased_at,
      }));

      return { content: [{ type: 'text', text: JSON.stringify({ count: orders.length, orders }, null, 2) }] };
    }
  );

  // ─── get_order_details ──────────────────────────────────────────────────
  server.registerTool(
    'get_order_details',
    {
      description: 'Get full details of a single order by its order ID, including all line items (products, quantities, prices).',
      inputSchema: {
        order_id: z.number().int().describe('The purchase_id of the order'),
      },
    },
    async ({ order_id }) => {
      const [[purchase]] = await pool.query('SELECT * FROM purchases WHERE purchase_id = ?', [order_id]);
      if (!purchase) {
        return { content: [{ type: 'text', text: `No order found with ID ${order_id}.` }] };
      }
      const [items] = await pool.query('SELECT * FROM purchase_items WHERE purchase_id = ?', [order_id]);

      const result = {
        order_id: purchase.purchase_id,
        customer: {
          name: purchase.customer_name,
          email: purchase.customer_email,
          phone: purchase.customer_phone,
          address: purchase.customer_address,
        },
        status: purchase.status,
        total: fmt(purchase.total_amount),
        placed_at: purchase.purchased_at,
        updated_at: purchase.updated_at,
        items: items.map(i => ({
          product: i.product_name,
          quantity: i.quantity,
          unit_price: fmt(i.unit_price),
          subtotal: fmt(i.subtotal),
        })),
      };

      return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
    }
  );

  // ─── list_products ───────────────────────────────────────────────────────
  server.registerTool(
    'list_products',
    {
      description:
        'List products in the catalog with optional filters by category, stock status, or featured flag. ' +
        'Use this to check what products exist, their prices, and availability.',
      inputSchema: {
        category: z.string().optional().describe('Filter by category name (e.g. Espresso, Drip, Pod, Manual, Commercial)'),
        in_stock: z.boolean().optional().describe('Filter by stock status: true = in stock, false = out of stock'),
        featured: z.boolean().optional().describe('Filter to only featured products'),
        search: z.string().optional().describe('Search by product name (partial match)'),
      },
    },
    async ({ category, in_stock, featured, search }) => {
      const params = [];
      let where = ' WHERE p.is_deleted = 0';
      if (category !== undefined) { where += ' AND c.name = ?'; params.push(category); }
      if (in_stock !== undefined) { where += ' AND p.in_stock = ?'; params.push(in_stock ? 1 : 0); }
      if (featured !== undefined) { where += ' AND p.is_featured = ?'; params.push(featured ? 1 : 0); }
      if (search)                 { where += ' AND p.name LIKE ?'; params.push(`%${search}%`); }

      const [rows] = await pool.query(
        `SELECT p.product_id, p.name, p.price, c.name AS category, p.in_stock, p.is_featured
         FROM products p LEFT JOIN categories c ON p.category_id = c.category_id
         ${where} ORDER BY p.name`,
        params
      );

      const products = rows.map(r => ({
        id: r.product_id,
        name: r.name,
        price: fmt(r.price),
        category: r.category,
        in_stock: r.in_stock === 1,
        featured: r.is_featured === 1,
      }));

      return { content: [{ type: 'text', text: JSON.stringify({ count: products.length, products }, null, 2) }] };
    }
  );

  // ─── get_product ─────────────────────────────────────────────────────────
  server.registerTool(
    'get_product',
    {
      description: 'Get full details of a single product by its exact name or product ID, including description, price, category, and stock status.',
      inputSchema: {
        name_or_id: z.string().describe('The product name (e.g. "Breville Barista Express") or product UUID'),
      },
    },
    async ({ name_or_id }) => {
      const [rows] = await pool.query(
        `SELECT p.*, c.name AS category_name
         FROM products p LEFT JOIN categories c ON p.category_id = c.category_id
         WHERE p.is_deleted = 0 AND (p.product_id = ? OR p.name LIKE ?)
         LIMIT 1`,
        [name_or_id, `%${name_or_id}%`]
      );

      if (!rows.length) {
        return { content: [{ type: 'text', text: `No product found matching "${name_or_id}".` }] };
      }

      const p = rows[0];
      const result = {
        id: p.product_id,
        name: p.name,
        description: p.description,
        price: fmt(p.price),
        category: p.category_name,
        in_stock: p.in_stock === 1,
        featured: p.is_featured === 1,
        image_url: p.image_url,
      };

      return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
    }
  );

  // ─── get_low_stock_products ──────────────────────────────────────────────
  server.registerTool(
    'get_low_stock_products',
    {
      description: 'Get a list of all products that are currently OUT OF STOCK. Useful for restocking decisions.',
      inputSchema: {},
    },
    async () => {
      const [rows] = await pool.query(
        `SELECT p.product_id, p.name, p.price, c.name AS category
         FROM products p LEFT JOIN categories c ON p.category_id = c.category_id
         WHERE p.is_deleted = 0 AND p.in_stock = 0
         ORDER BY p.name`
      );

      const products = rows.map(r => ({ id: r.product_id, name: r.name, price: fmt(r.price), category: r.category }));
      return { content: [{ type: 'text', text: JSON.stringify({ out_of_stock_count: products.length, products }, null, 2) }] };
    }
  );

  // ─── get_top_products ────────────────────────────────────────────────────
  server.registerTool(
    'get_top_products',
    {
      description:
        'Get the best-selling products ranked by total revenue or total quantity sold, based on completed (non-cancelled) orders. ' +
        'Useful for identifying popular products.',
      inputSchema: {
        rank_by: z.enum(['revenue', 'quantity']).default('revenue').describe('Rank products by total revenue or total quantity sold'),
        limit: z.number().int().min(1).max(50).default(5).describe('Number of top products to return (default 5)'),
      },
    },
    async ({ rank_by, limit }) => {
      const orderCol = rank_by === 'quantity' ? 'total_quantity' : 'total_revenue';

      const [rows] = await pool.query(
        `SELECT
           pi.product_id,
           pi.product_name,
           SUM(pi.quantity) AS total_quantity,
           SUM(pi.subtotal) AS total_revenue,
           COUNT(DISTINCT pi.purchase_id) AS order_count
         FROM purchase_items pi
         JOIN purchases p ON pi.purchase_id = p.purchase_id
         WHERE p.status != 'cancelled'
         GROUP BY pi.product_id, pi.product_name
         ORDER BY ${orderCol} DESC
         LIMIT ?`,
        [limit ?? 5]
      );

      const products = rows.map(r => ({
        product: r.product_name,
        total_quantity_sold: r.total_quantity,
        total_revenue: fmt(r.total_revenue),
        order_count: r.order_count,
      }));

      return { content: [{ type: 'text', text: JSON.stringify({ ranked_by: rank_by, products }, null, 2) }] };
    }
  );

  // ─── get_customer_history ────────────────────────────────────────────────
  server.registerTool(
    'get_customer_history',
    {
      description: 'Get the full order history for a customer by their email address — all orders, totals, and statuses.',
      inputSchema: {
        email: z.string().describe('Customer email address'),
      },
    },
    async ({ email }) => {
      const [rows] = await pool.query(
        `SELECT purchase_id, customer_name, total_amount, status, purchased_at
         FROM purchases WHERE customer_email = ? ORDER BY purchased_at DESC`,
        [email]
      );

      if (!rows.length) {
        return { content: [{ type: 'text', text: `No orders found for ${email}.` }] };
      }

      const totalSpent = rows
        .filter(r => r.status !== 'cancelled')
        .reduce((sum, r) => sum + parseFloat(r.total_amount), 0);

      const result = {
        email,
        customer_name: rows[0].customer_name,
        total_orders: rows.length,
        total_spent: fmt(totalSpent),
        orders: rows.map(r => ({
          order_id: r.purchase_id,
          total: fmt(r.total_amount),
          status: r.status,
          date: r.purchased_at,
        })),
      };

      return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
    }
  );
}
