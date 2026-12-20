-- The folder an organization's files are kept under in Storage: its name, made safe for a file path.
-- Set the first time something is filed and then kept, so renaming an organization does not split its files.
-- Unique whatever the capitals, so two organizations can never share a folder.
ALTER TABLE organizations ADD COLUMN folder_name text;
CREATE UNIQUE INDEX organizations_folder_name ON organizations (lower(folder_name));
