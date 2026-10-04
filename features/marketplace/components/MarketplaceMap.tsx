"use client";

import * as React from "react";
import Link from "next/link";
import Map, { Marker, Popup, Source, Layer } from "react-map-gl/maplibre";
import type { LayerSpecification } from "maplibre-gl";
import { MapPin, ArrowRight } from "lucide-react";
import type { FeatureCollection } from "geojson";

import { Money } from "@/components/shared/Money";
import { Distance } from "@/components/shared/Distance";
import { TradeModeLabel } from "@/components/shared/TradeModeLabel";
import { Button } from "@/components/ui/Button";
import { logger } from "@/lib/logger";
import type { MarketplaceMapItem } from "../types";

import "maplibre-gl/dist/maplibre-gl.css";

const MAP_TILE_URL =
  process.env.NEXT_PUBLIC_MAP_TILE_URL ||
  "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";

const OSM_STYLE = {
  version: 8 as const,
  sources: {
    osm: {
      type: "raster" as const,
      tiles: [MAP_TILE_URL.replace("{s}", "a")],
      tileSize: 256,
      attribution:
        "© <a href='https://www.openstreetmap.org/copyright'>OpenStreetMap</a>",
    },
  },
  layers: [
    {
      id: "osm",
      type: "raster" as const,
      source: "osm",
    },
  ],
};

/** Lapisan lingkaran radius pencarian (GeoJSON circle approx menggunakan Marker + CSS). */
const radiusLayerStyle: LayerSpecification = {
  id: "radius-fill",
  type: "fill",
  source: "radius",
  paint: {
    "fill-color": "#366854",
    "fill-opacity": 0.06,
  },
};

const radiusOutlineStyle: LayerSpecification = {
  id: "radius-outline",
  type: "line",
  source: "radius",
  paint: {
    "line-color": "#366854",
    "line-width": 1.5,
    "line-dasharray": [4, 6],
  },
};

/** Buat GeoJSON polygon pendekatan lingkaran radius. */
function makeRadiusGeoJson(
  centerLat: number,
  centerLng: number,
  radiusKm: number,
): FeatureCollection {
  const points = 64;
  const coords: [number, number][] = [];
  for (let i = 0; i <= points; i++) {
    const angle = (i / points) * 2 * Math.PI;
    const dlat = (radiusKm / 111.32) * Math.sin(angle);
    const dlng =
      (radiusKm / (111.32 * Math.cos((centerLat * Math.PI) / 180))) * Math.cos(angle);
    coords.push([centerLng + dlng, centerLat + dlat]);
  }
  return {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        geometry: { type: "Polygon", coordinates: [coords] },
        properties: {},
      },
    ],
  };
}

export function MarketplaceMap({
  items,
  userLocation,
  radiusKm,
}: {
  items: MarketplaceMapItem[];
  userLocation: { lat: number; lng: number };
  radiusKm: number;
}) {
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [mapError, setMapError] = React.useState(false);

  const selectedItem = items.find((i) => i.id === selectedId) ?? null;
  const radiusGeoJson = makeRadiusGeoJson(userLocation.lat, userLocation.lng, radiusKm);

  const zoom = radiusKm <= 5 ? 13 : radiusKm <= 15 ? 12 : 11;

  if (mapError) {
    return (
      <div className="flex h-[480px] w-full flex-col items-center justify-center gap-4 rounded-lg border border-border bg-surface-muted p-6 text-center sm:h-[540px]">
        <MapPin className="size-10 text-muted-foreground" aria-hidden="true" />
        <div>
          <p className="text-body-strong text-foreground">Peta gagal dimuat</p>
          <p className="mt-1 text-caption text-muted-foreground">
            Periksa koneksi internet Anda. Gunakan tampilan daftar di bawah.
          </p>
        </div>
        <Button asChild variant="secondary" size="sm">
          <Link href="/jelajah">Lihat Daftar Panen</Link>
        </Button>
      </div>
    );
  }

  return (
    <div
      className="relative h-[480px] w-full overflow-hidden rounded-lg border border-border bg-surface-muted sm:h-[540px]"
      aria-label="Peta sebaran panen terdekat"
    >
      <Map
        initialViewState={{
          longitude: userLocation.lng,
          latitude: userLocation.lat,
          zoom,
        }}
        mapStyle={OSM_STYLE}
        scrollZoom={false}
        attributionControl={false}
        onError={(e) => {
          logger.warn("MarketplaceMap: error memuat peta", {
            error: e.error?.message,
          });
          setMapError(true);
        }}
        style={{ width: "100%", height: "100%" }}
        reuseMaps
      >
        {/* Lingkaran Radius Pencarian */}
        <Source id="radius" type="geojson" data={radiusGeoJson}>
          <Layer {...radiusLayerStyle} />
          <Layer {...radiusOutlineStyle} />
        </Source>

        {/* Titik Lokasi Pengguna (Approx / Snapped) */}
        <Marker longitude={userLocation.lng} latitude={userLocation.lat} anchor="center">
          <div
            className="relative flex items-center justify-center"
            title="Area sekitar Anda (± 300 m)"
          >
            <span className="absolute inline-flex h-4 w-4 animate-ping rounded-full bg-primary opacity-50" />
            <span className="relative inline-flex h-3 w-3 rounded-full border-2 border-white bg-primary shadow-sm" />
          </div>
        </Marker>

        {/* Penanda Panen Terdekat (HANYA titik ter-snap) */}
        {items.map((item) => {
          const isBarter = item.tradeMode === "barter";
          return (
            <Marker
              key={item.id}
              longitude={item.lng}
              latitude={item.lat}
              anchor="center"
              onClick={(e) => {
                e.originalEvent.stopPropagation();
                setSelectedId(item.id === selectedId ? null : item.id);
              }}
            >
              <button
                type="button"
                aria-label={`Panen: ${item.title}`}
                className={`flex h-7 w-7 items-center justify-center rounded-full border-2 border-white shadow-md transition-transform hover:scale-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  isBarter ? "bg-barter" : "bg-primary"
                }`}
              >
                <MapPin className="size-3.5 text-white" aria-hidden="true" />
              </button>
            </Marker>
          );
        })}

        {/* Popup Kartu Ringkas Listing */}
        {selectedItem && (
          <Popup
            longitude={selectedItem.lng}
            latitude={selectedItem.lat}
            anchor="bottom"
            offset={16}
            closeButton={false}
            onClose={() => setSelectedId(null)}
            className="tanera-map-popup"
          >
            <div className="w-52 space-y-2 p-1 text-left">
              <div className="space-y-1">
                <TradeModeLabel mode={selectedItem.tradeMode} />
                <h4 className="line-clamp-2 text-sm font-semibold text-foreground">
                  {selectedItem.title}
                </h4>
                <div className="flex items-baseline justify-between text-caption">
                  {selectedItem.tradeMode === "barter" ? (
                    <span className="font-medium text-barter">Barter</span>
                  ) : selectedItem.pricePerUnit !== null ? (
                    <Money
                      amount={selectedItem.pricePerUnit}
                      unit={selectedItem.unit}
                      className="font-semibold text-primary"
                    />
                  ) : null}
                  <Distance meters={selectedItem.distanceM} />
                </div>
              </div>
              <Link
                href={`/jelajah/${selectedItem.id}`}
                className="inline-flex w-full items-center justify-center gap-1 rounded-md bg-primary px-3 py-1.5 text-caption font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
                onClick={() => setSelectedId(null)}
              >
                <span>Lihat Detail</span>
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </div>
          </Popup>
        )}
      </Map>
    </div>
  );
}
