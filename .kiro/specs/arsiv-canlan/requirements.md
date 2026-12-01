# Requirements

R1. WHEN a user supplies a CSV in UTF-8 or Windows-1254, THE SYSTEM SHALL decode it correctly.
R2. THE SYSTEM SHALL auto-detect the delimiter (; , tab |) and handle quoted fields.
R3. THE SYSTEM SHALL read prices in Turkish (1.249,90) and English (1,249.90) notation without converting currency.
R4. IF a price cannot be read, THEN THE SYSTEM SHALL leave it empty and report the row.
R5. THE SYSTEM SHALL strip HTML from titles and descriptions, repair mojibake, and cut titles to 80 characters at a word boundary.
R6. THE SYSTEM SHALL report duplicate SKUs, empty titles and missing title/price columns.
R7. THE SYSTEM SHALL export UTF-8 CSV with columns SKU, Title, Description, Price, Currency, Quantity, ImageURL.
R8. THE SYSTEM SHALL process files locally with no network upload.
