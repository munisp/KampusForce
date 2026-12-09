/** "Showing 50 of 143 · Load 50 more" under a list that's fetched a page at a time. */
export function LoadMore({ shown, total, hasMore, loading, onLoad, noun = "" }: { shown: number; total: number; hasMore: boolean; loading: boolean; onLoad: () => void; noun?: string }) {
  if (!hasMore && shown >= total) return null;
  return <div className="load-more">
    <span>Showing {shown.toLocaleString()} of {total.toLocaleString()}{noun ? ` ${noun}` : ""}</span>
    {hasMore && <button type="button" className="button secondary small" disabled={loading} onClick={onLoad}>{loading ? "Loading…" : "Load more"}</button>}
  </div>;
}
