import {
  columnFilteringFeature,
  createFilteredRowModel,
  createSortedRowModel,
  filterFn_includesString,
  globalFilteringFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_basic,
  sortFn_text,
  tableFeatures,
  useTable,
  type CellData,
  type ColumnDef,
  type RowData,
  type TableFeatures,
  type SortingState,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import styles from "./DataTable.module.css";

declare module "@tanstack/react-table" {
  interface ColumnMeta<in out TFeatures extends TableFeatures, in out TData extends RowData, TValue extends CellData = CellData> {
    /** Money and counts line up on the right. */
    align?: "right";
  }
}

export const tableFeaturesSet = tableFeatures({
  rowSortingFeature,
  columnFilteringFeature,
  globalFilteringFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
  filterFns: { includesString: filterFn_includesString },
  sortFns: { alphanumeric: sortFn_alphanumeric, text: sortFn_text, basic: sortFn_basic },
});

export type Columns<T extends RowData> = ColumnDef<typeof tableFeaturesSet, T, any>[];

type Props<T extends { id: number; name: string }> = {
  data: T[];
  columns: Columns<T>;
  /** What the rows are, for the search box and the empty state, such as "deals". */
  noun: string;
  emptyText: string;
  addLabel: string;
  onAdd: () => void;
  onOpen: (row: T) => void;
  onEdit: (row: T) => void;
  onDelete: (row: T) => void;
  toolbar?: ReactNode;
  loading?: boolean;
  /** The rows couldn't be loaded, so an empty table doesn't mean there are none. */
  failed?: boolean;
};

/** R21: search across the text columns, sort by heading, add, and edit and delete on each row. */
export function DataTable<T extends { id: number; name: string }>({
  data,
  columns,
  noun,
  emptyText,
  addLabel,
  onAdd,
  onOpen,
  onEdit,
  onDelete,
  toolbar,
  loading,
  failed,
}: Props<T>) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [globalFilter, setGlobalFilter] = useState("");

  const table = useTable({
    features: tableFeaturesSet,
    columns,
    data,
    state: { sorting, globalFilter },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    globalFilterFn: "includesString",
    enableSortingRemoval: false,
    getRowId: (row) => String(row.id),
  });

  const rows = table.getRowModel().rows;

  return (
    <section className={`panel ${styles.panel}`}>
      <div className={styles.toolbar}>
        <label className={styles.search}>
          <Search size={16} aria-hidden />
          <span className="visually-hidden">Search {noun}</span>
          <input
            type="search"
            placeholder={`Search ${noun}`}
            value={globalFilter}
            onChange={(e) => setGlobalFilter(e.target.value)}
          />
        </label>
        {toolbar}
        <button type="button" className={`btn ${styles.add}`} onClick={onAdd}>
          <Plus size={16} aria-hidden />
          {addLabel}
        </button>
      </div>

      <table className={styles.table}>
        <thead>
          {table.getHeaderGroups().map((group) => (
            <tr key={group.id}>
              {group.headers.map((header) => {
                const sorted = header.column.getIsSorted();
                const align = header.column.columnDef.meta?.align;
                return (
                  <th
                    key={header.id}
                    className={align === "right" ? styles.right : undefined}
                    aria-sort={sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : undefined}
                  >
                    {header.column.getCanSort() ? (
                      <button type="button" className={styles.sort} onClick={header.column.getToggleSortingHandler()}>
                        <table.FlexRender header={header} />
                        {sorted === "asc" && <ArrowUp size={14} aria-hidden />}
                        {sorted === "desc" && <ArrowDown size={14} aria-hidden />}
                      </button>
                    ) : (
                      <table.FlexRender header={header} />
                    )}
                  </th>
                );
              })}
              <th className={styles.actionsHead}>
                <span className="visually-hidden">Actions</span>
              </th>
            </tr>
          ))}
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className={styles.row} onClick={() => onOpen(row.original)}>
              {row.getAllCells().map((cell) => {
                const align = cell.column.columnDef.meta?.align;
                return (
                  <td key={cell.id} className={align === "right" ? styles.right : undefined}>
                    <table.FlexRender cell={cell} />
                  </td>
                );
              })}
              <td className={styles.actions} onClick={(e) => e.stopPropagation()}>
                <button type="button" className="icon-btn" aria-label={`Edit ${row.original.name}`} onClick={() => onEdit(row.original)}>
                  <Pencil size={16} />
                </button>
                <button
                  type="button"
                  className="icon-btn danger"
                  aria-label={`Delete ${row.original.name}`}
                  onClick={() => onDelete(row.original)}
                >
                  <Trash2 size={16} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!loading && !failed && rows.length === 0 && (
        <p className={styles.empty}>{data.length === 0 ? emptyText : `No ${noun} match "${globalFilter}".`}</p>
      )}
      {failed && (
        <p className={styles.empty} role="alert">
          Couldn't load {noun}. Check that Accountable is still running, then refresh the page.
        </p>
      )}
      {loading && <p className={styles.empty}>Loading {noun}</p>}
    </section>
  );
}
