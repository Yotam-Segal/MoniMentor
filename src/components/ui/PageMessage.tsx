// What a page shows before its data is there: the error, or grey blocks where the content will be.
// Inside a page: `{!data && <PageMessage error={error} />}`
export default function PageMessage({ error }: { error?: string | null }) {
  if (error) return <p className="err">{error}</p>;
  return (
    <div className="skeleton" role="status" aria-label="טוען">
      <span />
      <span />
      <span />
    </div>
  );
}
