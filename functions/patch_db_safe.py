import os
import re

src_dir = r"d:\GitHub\financeiro\functions\src"
db_name = "financeiro-db"

for filename in os.listdir(src_dir):
    if not filename.endswith(".ts"): continue
    path = os.path.join(src_dir, filename)
    with open(path, "r", encoding="utf-8") as f:
        content = f.read()

    # 1. Add import for getFirestore
    if "admin.firestore()" in content and "import { getFirestore } from 'firebase-admin/firestore'" not in content:
        # insert it after imports
        content = content.replace("import * as admin from 'firebase-admin';", "import * as admin from 'firebase-admin';\nimport { getFirestore } from 'firebase-admin/firestore';")

    # 2. Replace admin.firestore() with getFirestore('financeiro-db')
    content = content.replace("admin.firestore()", f"getFirestore('{db_name}')")

    # 3. Add database parameter to triggers using simpler logic:
    # Instead of regex matching the whole object, just replace the starting brace of the options.
    # E.g. { document: 'invites/{inviteId}' -> { database: 'financeiro-db', document: 'invites/{inviteId}'
    
    triggers = ["onDocumentCreated", "onDocumentDeleted", "onDocumentWritten", "onDocumentUpdated"]
    for trigger in triggers:
        # Only replace if the word document: exists right after
        # E.g. onDocumentCreated({ document: '...'
        pattern = trigger + r"\(\s*\{"
        # We find the trigger and inject the database right at the start of the object
        # but we must ensure we don't do it twice if it's already there
        def repl(m):
            return m.group(0) + f"\n    database: '{db_name}',"
        
        # Only apply where we haven't already applied it (not containing financeiro-db)
        if db_name not in content and trigger in content:
            pass # We'll just rely on a regex that checks for document
        
        content = re.sub(trigger + r"\(\s*\{\s*(?!\s*database:)", trigger + r"({\n    database: '" + db_name + r"',\n    ", content)

    with open(path, "w", encoding="utf-8") as f:
        f.write(content)
    print(f"Updated {filename}")
