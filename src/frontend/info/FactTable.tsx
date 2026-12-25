import type { ReactNode } from "react";

type Row = { name: string; cells: readonly ReactNode[] };

// A table on wide screens. On a phone each row becomes a small block of its own,
// because the columns don't fit there. With shortCells they do fit.
export function FactTable({
  caption,
  columns: [nameColumn, ...columns],
  rows,
  shortCells = false,
}: {
  caption: string;
  columns: readonly string[];
  rows: readonly Row[];
  shortCells?: boolean;
}) {
  const nameWidth = shortCells ? "w-1/2" : columns.length > 1 ? "w-[26%]" : "w-[36%]";
  const space = "pr-3 last:pr-0 sm:pr-5";

  return (
    <>
      <table className={`w-full border-b border-border text-left ${shortCells ? "" : "hidden sm:table"}`}>
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b-2 border-foreground align-bottom">
            <th scope="col" className={`${nameWidth} ${space} py-3 font-bold`}>
              {nameColumn}
            </th>
            {columns.map((column) => (
              <th key={column} scope="col" className={`${space} py-3 font-bold`}>
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map(({ name, cells }) => (
            <tr key={name} className="align-top">
              <th scope="row" className={`${space} py-3 font-bold sm:py-3.5`}>
                {name}
              </th>
              {cells.map((cell, index) => (
                <td key={columns[index]} className={`${space} py-3 sm:py-3.5`}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>

      {!shortCells && (
        <ul aria-label={caption} className="divide-y divide-border border-y border-border sm:hidden">
          {rows.map(({ name, cells }) => (
            <li key={name} className="py-4">
              <p className="font-bold">{name}</p>
              {columns.length === 1 ? (
                <div className="mt-1">{cells[0]}</div>
              ) : (
                <dl className="mt-1.5 grid grid-cols-1 gap-3">
                  {cells.map((cell, index) => (
                    <div key={columns[index]}>
                      <dt className="text-muted">{columns[index]}</dt>
                      <dd>{cell}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
