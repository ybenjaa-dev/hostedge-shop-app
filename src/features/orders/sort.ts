export const ORDER_SORTS = ["newest", "oldest", "total_desc", "total_asc", "status"] as const;
export type OrderSort = (typeof ORDER_SORTS)[number];
export const SORT_SQL: Record<OrderSort, string> = { newest: "o.created_at DESC", oldest: "o.created_at ASC", total_desc: "o.total DESC, o.created_at DESC", total_asc: "o.total ASC, o.created_at DESC", status: "o.status ASC, o.created_at DESC" };
export const parseSort = (v: string | undefined): OrderSort => ((ORDER_SORTS as readonly string[]).includes(v ?? "") ? (v as OrderSort) : "newest");

