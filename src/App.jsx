import { useEffect, useMemo, useRef, useState } from "react";
import { MapContainer, TileLayer, Marker, Polyline, LayersControl, useMap } from "react-leaflet";
import L from "leaflet";
import { deleteRecord, getRecords, replaceRecords, saveRecord } from "./db.js";

const icon = new L.Icon({
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41]
});

const initialCenter = [-8.895, 33.445];
const initialBuildings = [
  "Academic Block",
  "Administration",
  "Dr Magufuli Library",
  "Workshop",
  "COSTE",
  "Estate Wing"
];

function Recenter({ point }) {
  const map = useMap();
  useEffect(() => {
    if (point) map.setView(point, 19);
  }, [point, map]);
  return null;
}

function makeId() {
  return globalThis.crypto?.randomUUID?.() ?? String(Date.now()) + Math.random();
}

export default function App() {
  const [records, setRecords] = useState([]);
  const [tab, setTab] = useState("capture");
  const [kind, setKind] = useState("Building");
  const [name, setName] = useState("");
  const [building, setBuilding] = useState(initialBuildings[0]);
  const [wing, setWing] = useState("");
  const [floor, setFloor] = useState("");
  const [code, setCode] = useState("");
  const [description, setDescription] = useState("");
  const [point, setPoint] = useState(null);
  const [accuracy, setAccuracy] = useState(null);
  const [pathPoints, setPathPoints] = useState([]);
  const [recording, setRecording] = useState(false);
  const [status, setStatus] = useState("Ready to collect campus GPS data.");
  const watchId = useRef(null);
  const fileInput = useRef(null);

  const buildings = useMemo(() => {
    const names = records.filter(r => r.kind === "Building").map(r => r.name);
    return [...new Set([...initialBuildings, ...names])];
  }, [records]);

  useEffect(() => {
    getRecords().then(setRecords).catch(() => setStatus("Could not load local records."));
    return () => {
      if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current);
    };
  }, []);

  async function refresh() {
    setRecords(await getRecords());
  }

  function locate() {
    if (!navigator.geolocation) {
      setStatus("This browser does not support GPS location.");
      return;
    }
    setStatus("Getting your current GPS position…");
    navigator.geolocation.getCurrentPosition(
      position => {
        const next = [position.coords.latitude, position.coords.longitude];
        setPoint(next);
        setAccuracy(position.coords.accuracy);
        setStatus("GPS position captured. Check the map before saving.");
      },
      error => setStatus(error.message || "Could not get GPS. Check location permission and GPS."),
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 }
    );
  }

  async function saveCurrent() {
    if (!name.trim()) {
      setStatus("Enter a name before saving.");
      return;
    }
    if (!point && kind !== "Walking Path") {
      setStatus("Capture a GPS position before saving this record.");
      return;
    }
    if (kind === "Walking Path" && pathPoints.length < 2) {
      setStatus("Record a walking path with at least two GPS points.");
      return;
    }
    const record = {
      id: makeId(),
      kind,
      name: name.trim(),
      building: kind === "Building" ? "" : building,
      wing: kind === "Venue" ? wing.trim() : "",
      floor: kind === "Venue" ? floor.trim() : "",
      code: kind === "Venue" ? code.trim() : "",
      description: description.trim(),
      coordinates: kind === "Walking Path" ? pathPoints : point,
      accuracy: kind === "Walking Path" ? null : accuracy,
      createdAt: new Date().toISOString()
    };
    await saveRecord(record);
    await refresh();
    setName("");
    setWing("");
    setFloor("");
    setCode("");
    setDescription("");
    setPathPoints([]);
    setStatus("Record saved on this device.");
  }

  function startPath() {
    if (!navigator.geolocation) {
      setStatus("This browser does not support GPS tracking.");
      return;
    }
    setPathPoints([]);
    setRecording(true);
    setStatus("Recording walking path. Keep this page open while walking.");
    watchId.current = navigator.geolocation.watchPosition(
      position => {
        const coords = [position.coords.latitude, position.coords.longitude];
        setPathPoints(previous => [...previous, coords]);
        setPoint(coords);
        setAccuracy(position.coords.accuracy);
      },
      error => setStatus(error.message || "GPS tracking error."),
      { enableHighAccuracy: true, maximumAge: 1000, timeout: 20000 }
    );
  }

  function stopPath() {
    if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current);
    watchId.current = null;
    setRecording(false);
    setStatus(`Path recording stopped. ${pathPoints.length} points collected.`);
  }

  async function removeRecord(id) {
    await deleteRecord(id);
    await refresh();
  }

  function exportJSON() {
    const blob = new Blob([JSON.stringify({
      app: "MUST GPS Data Collector",
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      records
    }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "must-campus-gps-data.json";
    link.click();
    URL.revokeObjectURL(url);
    setStatus("JSON backup exported.");
  }

  async function importJSON(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!Array.isArray(data.records)) throw new Error("Invalid file format");
      if (!window.confirm("Import will replace all records currently saved on this device. Continue?")) return;
      await replaceRecords(data.records);
      await refresh();
      setStatus("JSON records imported successfully.");
    } catch {
      setStatus("Could not import this file. Please choose a valid collector JSON export.");
    } finally {
      event.target.value = "";
    }
  }

  const activeLine = kind === "Walking Path" ? pathPoints : [];

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand-mark">M</div>
        <div>
          <strong>MUST GPS Data Collector</strong>
          <span>Campus field mapping tool</span>
        </div>
        <span className="offline-tag">LOCAL-FIRST</span>
      </header>

      <main className="main-layout">
        <section className="intro">
          <p className="eyebrow">MUST VENUE FINDER · FIELD WORK</p>
          <h1>Collect campus location data.</h1>
          <p>Capture Building and Venue coordinates, then record walking paths between campus locations. Your records are saved on this device.</p>
        </section>

        <nav className="tabs">
          <button className={tab === "capture" ? "active" : ""} onClick={() => setTab("capture")}>Collect Data</button>
          <button className={tab === "records" ? "active" : ""} onClick={() => setTab("records")}>My Records ({records.length})</button>
        </nav>

        {tab === "capture" ? (
          <div className="workspace">
            <section className="panel form-panel">
              <div className="panel-heading">
                <div><p className="eyebrow">NEW FIELD RECORD</p><h2>Capture location</h2></div>
                <span className="step-number">01</span>
              </div>

              <label>What are you collecting?</label>
              <select value={kind} onChange={e => { setKind(e.target.value); setPathPoints([]); }}>
                <option>Building</option>
                <option>Venue</option>
                <option>Walking Path</option>
              </select>

              <label>Record name</label>
              <input value={name} onChange={e => setName(e.target.value)} placeholder={kind === "Walking Path" ? "e.g. Library to Academic Block" : kind === "Building" ? "e.g. Academic Block" : "e.g. Lecture Room 1"} />

              {kind !== "Building" && <>
                <label>Parent Building</label>
                <select value={building} onChange={e => setBuilding(e.target.value)}>
                  {buildings.map(item => <option key={item}>{item}</option>)}
                </select>
              </>}

              {kind === "Venue" && <>
                <label>Wing (optional)</label>
                <input value={wing} onChange={e => setWing(e.target.value)} placeholder="e.g. East Wing" />
                <label>Floor (optional)</label>
                <input value={floor} onChange={e => setFloor(e.target.value)} placeholder="e.g. Ground Floor" />
                <label>Venue code (optional)</label>
                <input value={code} onChange={e => setCode(e.target.value)} placeholder="e.g. LAB-03" />
              </>}

              <label>Description / field notes</label>
              <textarea value={description} onChange={e => setDescription(e.target.value)} rows="3" placeholder="Add useful notes about this location…" />

              {kind === "Walking Path" ? (
                <div className="path-controls">
                  {!recording ? <button className="button secondary full" onClick={startPath}>Start GPS Path Recording</button> : <button className="button danger full" onClick={stopPath}>Stop Recording ({pathPoints.length} points)</button>}
                  <p className="helper">Walk along the actual pedestrian route. Keep this page open and your phone awake.</p>
                </div>
              ) : (
                <button className="button secondary full" onClick={locate}>Capture Current GPS Position</button>
              )}

              <div className="coordinate-box">
                <span>GPS coordinates</span>
                <strong>{point ? `${point[0].toFixed(6)}, ${point[1].toFixed(6)}` : "Not captured yet"}</strong>
                {accuracy !== null && <small>Reported accuracy: ±{Math.round(accuracy)} metres</small>}
                {kind === "Walking Path" && <small>{pathPoints.length} path points recorded</small>}
              </div>

              <button className="button primary full" onClick={saveCurrent}>Save Record on This Device</button>
              <p className="helper">Tip: capture a position more than once if GPS accuracy is poor. Save the best reading.</p>
              <div className="status-message" role="status">{status}</div>
            </section>

            <section className="panel map-panel">
              <div className="panel-heading">
                <div><p className="eyebrow">LIVE GPS PREVIEW</p><h2>Location map</h2></div>
                <span className="map-label">Street Map / Satellite</span>
              </div>
              <div className="map-wrap">
                <MapContainer center={point || initialCenter} zoom={point ? 19 : 16} minZoom={3} maxZoom={22} zoomSnap={0.5} zoomDelta={0.5} wheelPxPerZoomLevel={60} scrollWheelZoom={true} touchZoom={true}>
                  <LayersControl position="topright">
                    <LayersControl.BaseLayer checked name="Street Map">
                      <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" maxNativeZoom={19} maxZoom={22} />
                    </LayersControl.BaseLayer>
                    <LayersControl.BaseLayer name="Satellite">
                      <TileLayer attribution='&copy; <a href="https://www.esri.com/">Esri</a>, Maxar, Earthstar Geographics, and the GIS User Community' url="https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}" maxNativeZoom={19} maxZoom={22} />
                    </LayersControl.BaseLayer>
                  </LayersControl>
                  <Recenter point={point} />
                  {point && <Marker position={point} icon={icon} />}
                  {activeLine.length > 1 && <Polyline positions={activeLine} />}
                </MapContainer>
              </div>
              <div className="map-note"><span className="map-dot"></span> Map tiles need internet. GPS capture and saved records can work offline after the app has loaded.</div>
            </section>
          </div>
        ) : (
          <section className="panel records-panel">
            <div className="panel-heading">
              <div><p className="eyebrow">ON THIS DEVICE</p><h2>Collected records</h2></div>
              <strong className="record-count">{records.length} records</strong>
            </div>
            <div className="record-actions">
              <button className="button primary" onClick={exportJSON} disabled={!records.length}>Export JSON</button>
              <button className="button secondary" onClick={() => fileInput.current?.click()}>Import JSON</button>
              <input ref={fileInput} type="file" accept="application/json,.json" hidden onChange={importJSON} />
            </div>
            {records.length ? <div className="record-list">
              {records.map(record => <article className="record-item" key={record.id}>
                <div className="record-type">{record.kind === "Walking Path" ? "PATH" : record.kind.toUpperCase()}</div>
                <div className="record-info">
                  <strong>{record.name}</strong>
                  <span>{record.building || "Campus"}{record.wing ? ` · ${record.wing}` : ""}{record.floor ? ` · ${record.floor}` : ""}</span>
                  <small>{record.kind === "Walking Path" ? `${record.coordinates.length} GPS points` : record.coordinates.map(n => n.toFixed(6)).join(", ")}</small>
                </div>
                <button className="delete-button" onClick={() => removeRecord(record.id)} aria-label={`Delete ${record.name}`}>Delete</button>
              </article>)}
            </div> : <div className="empty-state"><strong>No records yet</strong><p>Start collecting Building coordinates, Venue coordinates, or walking paths.</p></div>}
            <p className="helper warning">Important: Export a JSON backup before importing. Import replaces the records currently stored on this device.</p>
          </section>
        )}
      </main>
      <footer>Standalone field tool · Data stays in this browser until you export it</footer>
    </div>
  );
}