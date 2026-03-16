export interface CsvColumn {
  key: string
  label: string
}

export function toCsv(rows: Record<string, any>[], columns: CsvColumn[]): string {
  const header = columns.map((c) => escapeCsvField(c.label)).join(",")
  const body = rows.map((row) =>
    columns
      .map((c) => {
        const value = row[c.key]
        if (value === null || value === undefined) return ""
        return escapeCsvField(String(value))
      })
      .join(",")
  )
  return [header, ...body].join("\n")
}

function escapeCsvField(field: string): string {
  if (field.includes(",") || field.includes('"') || field.includes("\n")) {
    return `"${field.replace(/"/g, '""')}"`
  }
  return field
}
