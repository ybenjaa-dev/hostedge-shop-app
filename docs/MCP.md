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
| Lab research | `lab_get_full_item` `lab_search` `lab_compare` `lab_notes_list` `lab_note_get` `lab_note_save` `lab_note_append` `lab_note_delete` `lab_ads_list` `lab_ad_save` `lab_ad_from_text` `lab_ad_fetch_page` `lab_set_score` `lab_quick_add` `lab_duplicate_item` `lab_archive_items` |
| Angle pages | `angle_pages_list` `angle_page_get` `angle_page_save` `angle_page_set_status` `angle_page_delete` |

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

## Product Lab research

- **Start with** `lab_get_full_item`: one call returns the product with numbers, scorecard, ads, notes, links, ad copy and results, plus a markdown summary.
- **Economics** (`lab_save_item` → `economics`): costs, rates, `cpl` (ad cost per lead) and `otherCosts` (`{name, amount, basis: lead|confirmed|delivered|fixed}`, replaces the list). Reads return a verdict and projected earnings (100 leads by default; `lab_get` takes `leads` for any number).
- **Compare** 2–5 products with `lab_compare` (structured facts and a markdown table).
- **Notes** have a type (`research`, `competitor`, `supplier`, `creative`, `learning`, `decision`), a markdown body, tags and a pin. Notes written over MCP are marked as AI with the token's name.
- **Scorecard** (`lab_set_score`): demand, margin, competition, wow, logistics, compliance, each 1–5 with a reason; 5 is always the good end.

### Meta Ad Library

The store does not scrape Meta: its terms forbid automated collection and logged-out pages cannot be read by a server. Instead:

- `lab_ad_from_text` reads the visible text of an ad card (EN / FR / AR) that a person, or an agent browsing for the user, copied. Use `dryRun` to check first.
- `lab_ad_save` stores fields an agent saw (library ID, advertiser, start date, copies, countries, copy, landing page, media). Only record what was actually on screen.
- `lab_ad_fetch_page` reads title, picture and price from the advertiser's own site.

Meta's official Ad Library API (with your own identity-verified access token) returns commercial ads only for ads delivered in the EU/UK, and political or issue ads elsewhere. It is not integrated, and it would not cover ads shown only in Morocco.

"Ad strength" is a heuristic (days running and copies of the creative), not proof that a product sells.

AI provider keys (AI access → AI providers) are never readable or writable through MCP.
