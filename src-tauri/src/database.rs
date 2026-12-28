use rusqlite::{params, Connection, TransactionBehavior};
use serde_json::{Map, Value};
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Manager};

type Result<T> = std::result::Result<T, Box<dyn std::error::Error>>;

const SCHEMA: &str = "
    CREATE TABLE settings (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        revision INTEGER NOT NULL,
        data TEXT NOT NULL CHECK (json_type(data) = 'object')
    );
    CREATE TABLE instruments (
        ordinal INTEGER PRIMARY KEY,
        data TEXT NOT NULL,
        id TEXT GENERATED ALWAYS AS (json_extract(data, '$.id')) NOT NULL UNIQUE,
        name TEXT GENERATED ALWAYS AS (json_extract(data, '$.name')) NOT NULL
    );
    CREATE TABLE diagrams (
        ordinal INTEGER PRIMARY KEY,
        data TEXT NOT NULL,
        name TEXT GENERATED ALWAYS AS (json_extract(data, '$.name')) NOT NULL UNIQUE,
        instrument_id TEXT GENERATED ALWAYS AS (json_extract(data, '$.instrumentId')) NOT NULL
    );
    PRAGMA user_version = 1;";

fn database_path(app: &AppHandle) -> Result<PathBuf> {
    let dir = app.path().app_local_data_dir()?;
    std::fs::create_dir_all(&dir)?;
    Ok(dir.join(if cfg!(debug_assertions) {
        "FBM.dev.db"
    } else {
        "FBM.db"
    }))
}

fn initialized(db: &Connection) -> Result<bool> {
    let version: i64 = db.query_row("PRAGMA user_version", [], |row| row.get(0))?;
    if version == 1 {
        return Ok(true);
    }
    if version == 0 {
        let empty: bool = db.query_row(
            "SELECT NOT EXISTS(SELECT 1 FROM sqlite_schema)",
            [],
            |row| row.get(0),
        )?;
        if empty {
            return Ok(false);
        }
    }
    Err("Unrecognized FBM database. Use a compatible version of FBM.".into())
}

fn read_rows(db: &Connection, query: &str) -> Result<Value> {
    let mut statement = db.prepare(query)?;
    let rows = statement.query_map([], |row| row.get::<_, String>(0))?;
    let mut values = Vec::new();
    for row in rows {
        values.push(serde_json::from_str(&row?)?);
    }
    Ok(Value::Array(values))
}

fn read_profile(db: &Connection) -> Result<(i64, Value)> {
    let (revision, data): (i64, String) = db.query_row(
        "SELECT revision, data FROM settings WHERE id = 1",
        [],
        |row| Ok((row.get(0)?, row.get(1)?)),
    )?;
    let mut state: Map<String, Value> = serde_json::from_str(&data)?;
    state.insert(
        "customInstruments".into(),
        read_rows(db, "SELECT data FROM instruments ORDER BY ordinal")?,
    );
    state.insert(
        "diagrams".into(),
        read_rows(db, "SELECT data FROM diagrams ORDER BY ordinal")?,
    );
    Ok((revision, Value::Object(state)))
}

fn load(path: &Path) -> Result<Option<(i64, Value)>> {
    if !path.try_exists()? {
        return Ok(None);
    }
    let mut db = Connection::open(path)?;
    let tx = db.transaction()?;
    if !initialized(&tx)? {
        return Ok(None);
    }
    Ok(Some(read_profile(&tx)?))
}

fn save(path: &Path, expected: i64, state: Value) -> Result<i64> {
    let mut db = Connection::open(path)?;
    let tx = db.transaction_with_behavior(TransactionBehavior::Immediate)?;
    let revision = if initialized(&tx)? {
        tx.query_row("SELECT revision FROM settings WHERE id = 1", [], |row| {
            row.get::<_, i64>(0)
        })?
    } else {
        tx.execute_batch(SCHEMA)?;
        0
    };
    if revision != expected {
        return Err("This profile changed in another instance of FBM. Reopen it.".into());
    }

    let mut settings = state.as_object().ok_or("Expected an FBM profile")?.clone();
    for (key, table) in [
        ("customInstruments", "instruments"),
        ("diagrams", "diagrams"),
    ] {
        let items = settings
            .remove(key)
            .ok_or_else(|| format!("Missing {key}"))?;
        let rows = items.as_array().ok_or_else(|| format!("Invalid {key}"))?;
        // Only replace a library when it changed, not on every fret selection.
        if revision == 0
            || read_rows(&tx, &format!("SELECT data FROM {table} ORDER BY ordinal"))? != items
        {
            tx.execute(&format!("DELETE FROM {table}"), [])?;
            let mut insert = tx.prepare(&format!("INSERT INTO {table}(data) VALUES (?1)"))?;
            for item in rows {
                insert.execute([item.to_string()])?;
            }
        }
    }
    let next = revision + 1;
    tx.execute(
        "INSERT INTO settings(id, revision, data) VALUES (1, ?1, ?2)
         ON CONFLICT(id) DO UPDATE SET revision = excluded.revision, data = excluded.data",
        params![next, serde_json::to_string(&settings)?],
    )?;
    if revision == 0 && read_profile(&tx)?.1 != state {
        return Err("FBM profile verification failed. Import rolled back.".into());
    }
    tx.commit()?;
    Ok(next)
}

#[tauri::command]
pub async fn load_profile(app: AppHandle) -> std::result::Result<Option<(i64, Value)>, String> {
    database_path(&app)
        .and_then(|path| load(&path))
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub async fn save_profile(
    app: AppHandle,
    revision: i64,
    state: Value,
) -> std::result::Result<i64, String> {
    database_path(&app)
        .and_then(|path| save(&path, revision, state))
        .map_err(|error| error.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn profile() -> Value {
        json!({
            "language": "fr", "leftHanded": true, "instrumentId": "custom-b",
            "selectedInstrument": {"id":"custom-b","tuning":"Drop D"},
            "levelViews": {"advanced":{"chord":{"voicing":"drop24"}}},
            "customInstruments": [
                {"id":"custom-b","name":"Basse d’été","strings":["E1","A1","D2","G2"]},
                {"id":"custom-a","name":"Basse d’été"}
            ],
            "diagrams": [
                {"name":"Z","instrumentId":"custom-b","tuningPresetId":"bass-4-drop-d"},
                {"name":"A","instrumentId":"guitar-standard"}
            ]
        })
    }

    #[test]
    fn persists_order_and_unicode_across_reopens_and_rejects_stale_writes() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("FBM.db");
        assert_eq!(load(&path).unwrap(), None);
        assert_eq!(save(&path, 0, profile()).unwrap(), 1);
        assert_eq!(load(&path).unwrap(), Some((1, profile())));
        let mut next = profile();
        next["language"] = json!("it");
        next["customInstruments"].as_array_mut().unwrap().remove(0);
        next["diagrams"].as_array_mut().unwrap().remove(0);
        next["instrumentId"] = json!("guitar-standard");
        next["selectedInstrument"] = json!({"id":"guitar-standard"});
        assert_eq!(save(&path, 1, next.clone()).unwrap(), 2);
        assert!(save(&path, 0, profile()).is_err());
        assert!(save(&path, 1, profile()).is_err());
        let copy = dir.path().join("copy.db");
        std::fs::copy(&path, &copy).unwrap();
        assert_eq!(load(&copy).unwrap(), Some((2, next)));
    }

    #[test]
    fn invalid_diagrams_roll_back_both_initial_import_and_later_library_changes() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("FBM.db");
        let mut bad = profile();
        bad["customInstruments"] = json!([]);
        bad["diagrams"][1]["name"] = json!("Z");
        assert!(save(&path, 0, bad.clone()).is_err());
        assert_eq!(load(&path).unwrap(), None);
        save(&path, 0, profile()).unwrap();
        assert!(save(&path, 1, bad).is_err());
        assert_eq!(load(&path).unwrap(), Some((1, profile())));
    }

    #[test]
    fn refuses_unknown_databases_instead_of_treating_them_as_empty() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("FBM.db");
        let db = Connection::open(&path).unwrap();
        db.execute_batch("CREATE TABLE other (id INTEGER)").unwrap();
        assert!(load(&path).is_err());
        db.execute_batch("PRAGMA user_version = 2").unwrap();
        assert!(load(&path).is_err());
        assert!(save(&path, 0, profile()).is_err());
    }
}
