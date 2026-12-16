type DataTableProps = { head: string[]; rows: (string | number)[][] };

// The numbers behind a graph, folded away under "show as a table".
export default function DataTable({ head, rows }: DataTableProps) {
  return (
    <details className="datatable">
      <summary>הצג כטבלה</summary>
      <div className="scrollx">
        <table>
          <thead>
            <tr>
              {head.map((h, i) => (
                <th key={i}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                {r.map((c, j) => (
                  <td key={j}>{c}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
