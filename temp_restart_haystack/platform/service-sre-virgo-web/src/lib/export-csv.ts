/**
 * Downloads an array of objects as a CSV file.
 * Columns are derived from the keys of the first object.
 */
export function exportAsCsv(
  data: Record<string, unknown>[],
  filenamePrefix: string
): void {
  if (data.length === 0) return;

  const headers = Object.keys(data[0]);

  const escapeCell = (value: unknown): string => {
    if (value == null) return "";
    const str = typeof value === "object" ? JSON.stringify(value) : String(value);
    if (str.includes(",") || str.includes('"') || str.includes("\n")) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = [
    headers.join(","),
    ...data.map((row) => headers.map((h) => escapeCell(row[h])).join(",")),
  ];

  const blob = new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${filenamePrefix}-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
