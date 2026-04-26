const express = require("express");
const StaticMaps = require("staticmaps");

const app = express();
const PORT = process.env.PORT || 3000;

const TILE_SERVERS = [
  "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
  "https://a.tile.openstreetmap.org/{z}/{x}/{y}.png",
  "https://b.tile.openstreetmap.org/{z}/{x}/{y}.png",
  "https://c.tile.openstreetmap.org/{z}/{x}/{y}.png",
];

app.get("/", (req, res) => {
  res.send(`
    <h2>Resonite Map Server</h2>
    <p>Usage: <code>/map?lat={latitude}&lon={longitude}&zoom={1-18}&width={px}&height={px}</code></p>
    <p>Example: <a href="/map?lat=38.72&lon=-9.14&zoom=10">/map?lat=38.72&lon=-9.14&zoom=10</a></p>
    <p>Zoom: 1 (world) to 18 (street level). Recommended: 10-12 for city view.</p>
  `);
});

app.get("/map", async (req, res) => {
  const lat = parseFloat(req.query.lat);
  const lon = parseFloat(req.query.lon);
  const zoom = Math.min(18, Math.max(1, parseInt(req.query.zoom) || 10));
  const width = Math.min(1024, Math.max(64, parseInt(req.query.width) || 400));
  const height = Math.min(1024, Math.max(64, parseInt(req.query.height) || 300));

  if (isNaN(lat) || isNaN(lon)) {
    return res.status(400).send("Missing or invalid lat/lon.\nExample: /map?lat=38.72&lon=-9.14&zoom=10");
  }

  console.log(`Map request: lat=${lat} lon=${lon} zoom=${zoom} size=${width}x${height}`);

  for (const tileUrl of TILE_SERVERS) {
    try {
      const map = new StaticMaps({
        width,
        height,
        tileUrl,
        tileRequestHeader: {
          "User-Agent": "ResoniteMapServer/1.0 (self-hosted)",
          "Accept": "image/png,image/*",
        },
        tileRequestTimeout: 5000,
      });

      map.addCircle({
        coord: [lon, lat],
        radius: 8,
        fill: "#ff0000",
        width: 2,
        color: "#cc0000",
      });

      await map.render([lon, lat], zoom);
      const buffer = await map.image.buffer("image/png");

      res.writeHead(200, {
        "Content-Type": "image/png",
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "public, max-age=300",
        "Content-Length": buffer.length,
      });
      res.end(buffer);
      console.log(`Served using ${tileUrl}`);
      return;

    } catch (err) {
      console.warn(`Tile server failed: ${err.message}`);
      continue;
    }
  }

  res.status(500).send("All tile servers failed. Try again later.");
});

app.listen(PORT, () => {
  console.log(`Map server running at http://localhost:${PORT}`);
  console.log(`Example: http://localhost:${PORT}/map?lat=38.72&lon=-9.14&zoom=10`);
});
