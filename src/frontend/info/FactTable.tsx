import type { ReactNode } from "react";

type Row = { name: string; cells: readonly ReactNode[] };

// A table on wide screens. On a phone each row becomes a small block of its own,
// because the columns don't fit there. With shortCells, a row's answers stand
// next to each other in that block.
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
  // Two columns of text need more of the width than one, or than a yes or no.
  const nameWidth = columns.length > 1 && !shortCells ? "w-[26%]" : "w-[36%]";

  return (
    <>
      <table className="hidden w-full border-b border-border text-left sm:table">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b-2 border-foreground align-bottom">
            <th scope="col" className={`${nameWidth} py-3 pr-5 font-bold`}>
              {nameColumn}
            </th>
            {columns.map((column) => (
              <th key={column} scope="col" className="py-3 pr-5 font-bold last:pr-0">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map(({ name, cells }) => (
            <tr key={name} className="align-top">
              <th scope="row" className="py-3.5 pr-5 font-bold">
                {name}
              </th>
              {cells.map((cell, index) => (
                <td key={columns[index]} className="py-3.5 pr-5 last:pr-0">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>

      <ul aria-label={caption} className="divide-y divide-border border-y border-border sm:hidden">
        {rows.map(({ name, cells }) => (
          <li key={name} className="py-4">
            <p className="font-bold">{name}</p>
            {columns.length === 1 ? (
              <div className="mt-1">{cells[0]}</div>
            ) : (
              <dl className={`mt-1.5 grid gap-x-4 gap-y-3 ${shortCells ? "grid-cols-2" : "grid-cols-1"}`}>
                {cells.map((cell, index) => (
                  <div key={columns[index]} className={shortCells ? "flex flex-wrap gap-x-2" : undefined}>
                    <dt className="text-muted">{columns[index]}</dt>
                    <dd>{cell}</dd>
                  </div>
                ))}
              </dl>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
