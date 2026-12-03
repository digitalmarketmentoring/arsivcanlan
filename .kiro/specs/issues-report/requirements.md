# Requirements Document

## Introduction

After ArsivCanlan processes one or more product-export CSV files, the seller can download an issues report as a CSV file. The report collates every issue that `convertMany` already emitted — no new data is invented. The report gives sellers a structured, actionable record of every data problem found, with severity classification, plain-language explanations, and suggested fixes, in the seller's active UI language.

## Glossary

- **Issue_Reporter**: The pure function `toIssueReport(issues, items, lang)` in `lib.js` that transforms `result.issues` and `result.items` into a CSV string.
- **Issue**: An object `{ file, row, msg, code, sku }` as emitted by `convertMany`, representing one data problem in one source row. `sku` is an empty string for file-level issues (row 0 or 1 before data rows exist) and the SKU value of the row for all row-level issues.
- **Issue_Code**: A stable machine-readable string identifying the type of problem (e.g. `empty-title`, `price`, `dup-sku`).
- **Severity**: The classification of an issue as either `error` or `warning`, derived deterministically from its Issue_Code.
- **Report_Row**: One row in the issues report CSV, corresponding to one Issue.
- **Lang**: A string — `'en'` for English or `'tr'` for Turkish — representing the active UI language passed to `Issue_Reporter`.
- **Download_Button**: The UI control in `app.js` that triggers generation and download of the issues report.
- **Result**: The object returned by `convertMany`, containing `issues`, `items`, `rows`, `perFile`, `fixes`, and `stats`.

---

## Requirements

### Requirement 1: Issue Reporter Pure Function

**User Story:** As a seller, I want a machine-readable issues report so that I can audit data problems in a spreadsheet without manually reading the UI.

#### Acceptance Criteria

1. THE Issue_Reporter SHALL accept two arguments: `issues` (array of Issue objects from `convertMany`) and `lang` (string `'en'` or `'tr'`).
2. THE Issue_Reporter SHALL return a string in valid CSV format using the existing `toCSV` function from `lib.js`.
3. THE Issue_Reporter SHALL produce a header row with exactly these seven column names in this order: `File`, `Row`, `SKU`, `Issue Type`, `Severity`, `Explanation`, `Suggested Fix`.
4. WHEN `issues` is an empty array, THE Issue_Reporter SHALL return a CSV string containing only the header row.
5. THE Issue_Reporter SHALL be a pure function with no side effects, no DOM access, and no network calls.

---

### Requirement 2: Report Row Contents

**User Story:** As a seller, I want each issue row to contain the file name, row number, SKU, issue type, severity, explanation, and suggested fix so that I can locate and correct each problem.

#### Acceptance Criteria

1. FOR each Issue in `issues`, THE Issue_Reporter SHALL emit exactly one Report_Row containing: the source file name from `issue.file`, the source row number from `issue.row`, the SKU for that row (from `issue.sku`), the Issue_Code from `issue.code`, the Severity for that Issue_Code, the Explanation for that Issue_Code in the active Lang, and the Suggested Fix for that Issue_Code in the active Lang.
2. THE Issue_Reporter SHALL read the SKU directly from `issue.sku`; it SHALL NOT accept or use an `items` argument.
3. WHEN two source files share the same file name, each Issue's `sku` field SHALL still reflect the correct SKU for that specific row, because the SKU was recorded at issue-creation time inside `convertMany`.
4. FOR any `issues` array, `issue.sku` SHALL be an empty string when the issue is file-level (i.e. `issue.row` is 0 or 1 and no data rows have been processed yet for that file).
5. THE Issue_Reporter SHALL never invent data: every Report_Row SHALL correspond to an Issue present in the `issues` input array.
6. THE Issue_Reporter SHALL include all issues without a cap; the 60-item display limit in the UI does not apply to the downloaded report.

---

### Requirement 3: Severity Classification

**User Story:** As a seller, I want issues classified by severity so that I can prioritise errors over warnings.

#### Acceptance Criteria

1. THE Issue_Reporter SHALL classify the following Issue_Codes as `error`: `empty`, `no-title-col`, `no-price-col`, `empty-title`, `price`, `dup-sku`.
2. THE Issue_Reporter SHALL classify the following Issue_Codes as `warning`: `truncated`, `no-image`.
3. IF an Issue has an Issue_Code not listed in the severity mapping, THE Issue_Reporter SHALL classify it as `warning`.

---

### Requirement 4: Sort Order

**User Story:** As a seller, I want errors listed before warnings in the report so that the most critical problems are visible at the top.

#### Acceptance Criteria

1. THE Issue_Reporter SHALL output all Report_Rows with Severity `error` before all Report_Rows with Severity `warning`.
2. WHEN two Report_Rows have the same Severity, THE Issue_Reporter SHALL preserve the original order of the corresponding Issues from the `issues` input array.

---

### Requirement 5: Explanation and Suggested Fix Strings

**User Story:** As a seller, I want plain-language explanations and actionable fix suggestions in my UI language so that I know what went wrong and how to correct it.

#### Acceptance Criteria

1. WHEN `lang` is `'en'`, THE Issue_Reporter SHALL use the following English explanation and suggested-fix strings for each Issue_Code:

   | Issue_Code    | Explanation                                              | Suggested Fix                                           |
   |---------------|----------------------------------------------------------|---------------------------------------------------------|
   | `empty`       | File is empty or contains only a header row.             | Add data rows to the file before uploading.             |
   | `no-title-col`| No title column was found in the file header.            | Add a column named Title, Baslik, or UrunAdi.           |
   | `no-price-col`| No price column was found in the file header.            | Add a column named Price, Fiyat, or SatisFiyati.        |
   | `empty-title` | This row has no title value.                             | Enter a product title for this row.                     |
   | `price`       | The price value could not be parsed; left empty.         | Correct the price to a numeric format such as 1.249,90. |
   | `dup-sku`     | This SKU appears more than once in the input.            | Assign a unique SKU to each product row.                |
   | `truncated`   | The title was longer than 80 characters and was cut.     | Shorten the title to 80 characters or fewer.            |
   | `no-image`    | No image URL was provided for this row.                  | Add an image URL to the ImageURL column.                |

2. WHEN `lang` is `'tr'`, THE Issue_Reporter SHALL use the following Turkish explanation and suggested-fix strings for each Issue_Code:

   | Issue_Code    | Explanation                                                        | Suggested Fix                                                     |
   |---------------|--------------------------------------------------------------------|-------------------------------------------------------------------|
   | `empty`       | Dosya boş veya yalnızca başlık satırı içeriyor.                    | Yüklemeden önce dosyaya veri satırları ekle.                      |
   | `no-title-col`| Dosya başlığında başlık sütunu bulunamadı.                         | Title, Baslik veya UrunAdi adında bir sütun ekle.                 |
   | `no-price-col`| Dosya başlığında fiyat sütunu bulunamadı.                          | Price, Fiyat veya SatisFiyati adında bir sütun ekle.              |
   | `empty-title` | Bu satırda başlık değeri yok.                                      | Bu satır için bir ürün başlığı gir.                               |
   | `price`       | Fiyat değeri okunamadı; boş bırakıldı (uydurulmaz).                | Fiyatı 1.249,90 gibi sayısal bir biçimde düzelt.                  |
   | `dup-sku`     | Bu SKU girdide birden fazla kez geçiyor.                           | Her ürün satırına benzersiz bir SKU ata.                          |
   | `truncated`   | Başlık 80 karakterden uzundu ve kısaltıldı.                        | Başlığı 80 karakter veya daha kısa yap.                           |
   | `no-image`    | Bu satır için resim URL'si girilmemiş.                             | ImageURL sütununa bir resim URL'si ekle.                          |

3. WHEN `lang` is `'en'` and an Issue_Code is not in the mapping, THE Issue_Reporter SHALL use the Issue's `msg` field as the Explanation and an empty string as the Suggested Fix.
4. WHEN `lang` is `'tr'` and an Issue_Code is not in the mapping, THE Issue_Reporter SHALL use the Issue's `msg` field as the Explanation and an empty string as the Suggested Fix.

---

### Requirement 6: Download Button in the UI

**User Story:** As a seller, I want a one-click download button for the issues report so that I can export it without additional steps.

#### Acceptance Criteria

1. WHEN a resurrection result is displayed, THE UI SHALL show a Download Issues Report button alongside the existing export buttons.
2. WHEN the seller clicks the Download Issues Report button, THE UI SHALL call `toIssueReport(result.issues, lang)` and trigger a browser download of the returned CSV string.
3. THE UI SHALL name the downloaded file `arsivcanlan_issues.csv`.
4. WHEN no resurrection result exists, THE UI SHALL keep the Download Issues Report button disabled or hidden.
5. WHEN the seller switches language after a resurrection, THE UI SHALL use the new active language when the Download Issues Report button is next clicked.

---

### Requirement 7: No Network Use and No New Dependencies

**User Story:** As a seller, I want the report generated entirely in my browser so that my product data never leaves my device.

#### Acceptance Criteria

1. THE Issue_Reporter SHALL generate the CSV string without any network calls, fetch, or XHR.
2. THE Issue_Reporter SHALL use no external dependencies beyond the existing `toCSV` function already exported from `lib.js`.

---

### Requirement 8: Property Tests

**User Story:** As a developer, I want property tests for the issues report so that correctness is verified against arbitrary input, not just hand-picked examples.

#### Acceptance Criteria

1. FOR any non-empty `issues` array containing at least one `error`-severity Issue and at least one `warning`-severity Issue, the report rows returned by THE Issue_Reporter SHALL list all `error` rows before any `warning` row.
2. FOR any `issues` array (including empty), the first row of the CSV returned by THE Issue_Reporter SHALL equal `File,Row,SKU,Issue Type,Severity,Explanation,Suggested Fix` (accounting for RFC 4180 quoting by `toCSV`).
3. FOR any `issues` array, every data row in the CSV returned by THE Issue_Reporter SHALL correspond to an Issue present in the input `issues` array; THE Issue_Reporter SHALL add no rows not derived from the input.
4. FOR any `issues` array, the number of data rows (excluding the header) in the CSV returned by THE Issue_Reporter SHALL equal the length of the `issues` input array.
5. WHEN two files with identical names are processed and each produces at least one issue, THE Issue_Reporter SHALL emit Report_Rows whose SKU values match the SKU recorded on each Issue, without mixing up rows between the two files.

---

### Requirement 9: Formula-Injection Guard

**User Story:** As a seller, I want cells in the issues report sanitised against Excel formula injection so that opening the report in Excel does not execute arbitrary code from my own product data.

#### Acceptance Criteria

1. WHEN generating a Report_Row, IF the value of the `File` cell or the `SKU` cell starts with any of the characters `=`, `-`, `+`, `@`, tab (`\t`), or carriage return (`\r`), THE Issue_Reporter SHALL prefix that cell value with a single quote (`'`) before passing it to `toCSV`.
2. THE formula-injection guard SHALL apply only to the `File` and `SKU` columns (the two columns that carry seller-supplied free-text); it SHALL NOT alter the `Row`, `Issue Type`, `Severity`, `Explanation`, or `Suggested Fix` columns.
3. THE formula-injection guard SHALL NOT be applied to any existing marketplace export functions (`toTemplate`, `toCSV` when called outside `toIssueReport`).
4. FOR any `issues` array where any `issue.file` or `issue.sku` starts with a formula-trigger character, the corresponding cell in the CSV returned by THE Issue_Reporter SHALL begin with `'` followed by the original value.
