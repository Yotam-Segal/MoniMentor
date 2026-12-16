// What a page shows before its data is there: the error, or that it is loading.
// Inside a page: `{!data && <PageMessage error={error} />}`
export default function PageMessage({ error }: { error?: string | null }) {
  return error ? <p className="err">⚠️ {error}</p> : <p className="muted">טוען…</p>;
}
