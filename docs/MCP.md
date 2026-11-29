# AI access (MCP server)

Every store has a [Model Context Protocol](https://modelcontextprotocol.io) endpoint at `https://<your-store>/api/mcp`
(Streamable HTTP, stateless, JSON responses). An AI agent connected to it can run the store day to day.

## 1. Create a token

Admin → **AI access** (owner only). Pick a name, an expiry and the scopes:

| Scope | Allows |
| --- | --- |
| `read` | See products, orders, customers, reviews, appearance and the Product Lab |
| `write` | Create and edit products, categories, coupons, pages, order statuses, homepage, Product Lab |
| `destructive` | Delete products, categories, coupons, pages, reviews, lab entries |

The token is shown once. Only its SHA-256 is stored. Revoke it at any time on the same page.
Choose `read` + `write` for normal work; add `destructive` only when you need it.

## 2. Connect

Claude Code:

```bash
claude mcp add --transport http store https://your-store.example/api/mcp \
  --header "Authorization: Bearer $STORE_TOKEN"
```

Generic MCP clients:

```json
{
  "mcpServers": {
    "store": { "type": "http", "url": "https://your-store.example/api/mcp", "headers": { "Authorization": "Bearer YOUR_TOKEN" } }
  }
}
```

Quick check:

```bash
curl -s https://your-store.example/api/mcp \
  -H "Authorization: Bearer $STORE_TOKEN" -H "Content-Type: application/json" -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

## 3. Tools

| Area | Tools |
| --- | --- |
| Overview | `store_overview` |
| Products | `products_list` `products_get` `products_create` `products_update` `products_set_status` `products_add_image` `products_delete` |
| Categories, media | `categories_list` `categories_save` `categories_delete` `media_list` `media_upload` |
| Coupons, pages | `coupons_list` `coupons_save` `coupons_delete` `pages_list` `pages_get` `pages_save` `pages_delete` |
| Homepage | `appearance_get` `appearance_update` |
| Orders, customers, reviews | `orders_list` `orders_get` `orders_set_status` `orders_add_note` `customers_list` `reviews_list` `reviews_moderate` `reviews_delete` |
| Product Lab | `lab_list` `lab_get` `lab_save_item` `lab_add_link` `lab_add_media` `lab_save_creative` `lab_log_results` `lab_set_checklist` `lab_create_product` `lab_remove_entry` `lab_delete_item` |

`tools/list` only shows the tools the token's scopes allow. Money is in major units of the store currency.

Example request to an agent: *"Add 'magnetic blocks' to the product lab with a cost of 60 and a price of 249, save these
two ad library links and write three Darija hooks."*

## Security

- A token acts with the **manager** role. It cannot reach store settings and secrets, team members or passwords,
  tokens, carrier or ad-platform credentials, or backups.
- `read` includes customer names, phones and addresses. Treat the token like a staff login.
- Changes are recorded in the activity log as `MCP · <token name>`.
- Limits: 120 requests per minute per token; repeated bad tokens from one address are throttled.
- Requests carrying a foreign `Origin` header are refused.
- Pictures by URL: https only, public domain names only (no IP addresses or local names), redirects re-checked,
  5 MB maximum, image types verified from the bytes.
- Text coming from shoppers (reviews, order notes) is untrusted: review what an agent proposes before granting `destructive`.

The protocol has no server-initiated messages here: `GET` and `DELETE` answer 405. Videos are uploaded in the admin
(Product Lab → Media); through MCP add video links.
