import os
import re

src_dir = r"d:\GitHub\financeiro\functions\src"
db_name = "financeiro-db"

for filename in os.listdir(src_dir):
    if filename.endswith(".ts"):
        path = os.path.join(src_dir, filename)
        with open(path, "r", encoding="utf-8") as f:
            content = f.read()

        # Add import for getFirestore if not present, and it's needed
        if "admin.firestore()" in content and "getFirestore" not in content:
            content = "import { getFirestore } from 'firebase-admin/firestore';\n" + content
        
        # Replace admin.firestore() with getFirestore('financeiro-db')
        content = content.replace("admin.firestore()", f"getFirestore('{db_name}')")

        # Now update triggers: onDocumentCreated, onDocumentDeleted, onDocumentWritten, onDocumentUpdated
        # We need to add `database: 'financeiro-db'` inside the options object if it's not there.
        # Options object usually looks like { document: '...', secrets: [...] }
        # Regex to find trigger options
        triggers = ["onDocumentCreated", "onDocumentDeleted", "onDocumentWritten", "onDocumentUpdated"]
        for trigger in triggers:
            # Look for trigger({ document: '...'
            pattern = trigger + r"\(\s*\{([^}]*document:\s*['\"].*?['\"][^}]*)\}"
            
            def replace_trigger(match):
                inner = match.group(1)
                if "database:" not in inner:
                    # Append database: 'financeiro-db' to the options object
                    return trigger + "({" + inner + f", database: '{db_name}'" + "}"
                return match.group(0)

            content = re.sub(pattern, replace_trigger, content, flags=re.DOTALL)

        with open(path, "w", encoding="utf-8") as f:
            f.write(content)
        print(f"Updated {filename}")
