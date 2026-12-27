export function downloadCsv(filename: string, rows: string[][]): void {
  const body = rows
    .map((row) =>
      row
        .map((cell) => {
          const value = cell.replaceAll('"', '""')
          return /[;"\n]/.test(value) ? `"${value}"` : value
        })
        .join(";"),
    )
    .join("\n")
  const blob = new Blob(["\uFEFF", body], { type: "text/csv;charset=utf-8" })
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}
