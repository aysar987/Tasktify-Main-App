"use client";

import { AdvancedMarker, APIProvider, Map, useMap, useMapsLibrary, type MapMouseEvent } from "@vis.gl/react-google-maps";
import { LoaderCircle, LocateFixed, MapPin } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { FieldLabelText, inputClass } from "./ui";

/** An address as typed or picked, plus its point on the map when known. */
export type LocationValue = {
  address: string;
  point?: google.maps.LatLngLiteral;
  /** Google Maps place picked from the suggestions. */
  placeId?: string;
};

const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? "";
const mapId = process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID || "DEMO_MAP_ID";
/** Whole of Indonesia, shown until a point is picked. */
const INDONESIA = { center: { lat: -2.5, lng: 118 }, zoom: 4 };
const PICKED_ZOOM = 17;

type Props = {
  label: string;
  value: LocationValue;
  onChange: (value: LocationValue) => void;
  helper?: string;
  error?: string;
  required?: boolean;
  placeholder?: string;
  maxLength?: number;
  autoFocus?: boolean;
};

/**
 * Address field with Google Maps suggestions and a map whose pin can be moved
 * to the exact spot. Without a Maps API key it is a plain text field, so
 * ordering keeps working.
 */
export function LocationPicker(props: Props) {
  if (!apiKey) return <AddressField {...props} />;
  return (
    <APIProvider apiKey={apiKey} language="id" region="ID">
      <MapsLocationPicker {...props} />
    </APIProvider>
  );
}

function AddressField({ label, value, onChange, helper, error, required = true, placeholder, maxLength, autoFocus }: Props) {
  const id = useId();
  return (
    <div className="flex flex-col">
      <label htmlFor={id} className="text-base font-bold text-ink">
        <FieldLabelText label={label} required={required} />
      </label>
      <input
        id={id}
        value={value.address}
        onChange={(event) => onChange({ address: event.target.value })}
        aria-invalid={Boolean(error) || undefined}
        required={required}
        maxLength={maxLength}
        placeholder={placeholder}
        autoFocus={autoFocus}
        className={inputClass}
      />
      <FieldNotes error={error} helper={helper} />
    </div>
  );
}

function FieldNotes({ error, helper }: { error?: string; helper?: string }) {
  if (!error && !helper) return null;
  return (
    <span className="mt-2 flex flex-col gap-1">
      {error && <span role="alert" className="text-small font-semibold text-required">{error}</span>}
      {helper && <span className="text-small text-muted">{helper}</span>}
    </span>
  );
}

type Suggestion = { id: string; main: string; secondary: string; prediction: google.maps.places.PlacePrediction };

function MapsLocationPicker({ label, value, onChange, helper, error, required = true, placeholder, maxLength, autoFocus }: Props) {
  const id = useId();
  const listId = `${id}-suggestions`;
  const places = useMapsLibrary("places");
  const geocoding = useMapsLibrary("geocoding");
  const sessionToken = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const [query, setQuery] = useState("");
  // Suggestions are kept with the text they were found for, so stale ones never show.
  const [results, setResults] = useState<{ input: string; items: Suggestion[] }>({ input: "", items: [] });
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(-1);
  // Bumped when the map should move to the point (a suggestion or "my location"), not while dragging the pin.
  const [flyTo, setFlyTo] = useState(0);
  const [locating, setLocating] = useState(false);
  const [locateError, setLocateError] = useState("");
  const valueRef = useRef(value);
  useEffect(() => {
    valueRef.current = value;
  });
  const input = query.trim();
  const suggestions = input.length >= 3 && results.input === input ? results.items : [];

  // Ask for suggestions a moment after typing stops.
  useEffect(() => {
    if (!places || input.length < 3) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      sessionToken.current ??= new places.AutocompleteSessionToken();
      try {
        const { suggestions: found } = await places.AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input,
          sessionToken: sessionToken.current,
          includedRegionCodes: ["id"],
          language: "id",
          ...(valueRef.current.point ? { origin: valueRef.current.point } : {}),
        });
        if (cancelled) return;
        setResults({
          input,
          items: found.flatMap((item) => {
            const prediction = item.placePrediction;
            if (!prediction) return [];
            return [{
              id: prediction.placeId,
              main: prediction.mainText?.text ?? prediction.text.text,
              secondary: prediction.secondaryText?.text ?? "",
              prediction,
            }];
          }),
        });
        setHighlighted(-1);
      } catch {
        if (!cancelled) setResults({ input, items: [] });
      }
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [input, places]);

  async function choose(suggestion: Suggestion) {
    setOpen(false);
    setQuery("");
    const address = suggestion.prediction.text.text.slice(0, maxLength);
    onChange({ address, point: value.point, placeId: suggestion.id });
    try {
      const place = suggestion.prediction.toPlace();
      await place.fetchFields({ fields: ["location"] });
      const point = place.location?.toJSON();
      if (point) {
        onChange({ address, point, placeId: suggestion.id });
        setFlyTo((current) => current + 1);
      }
    } catch {
      // The address text is kept; the pin can still be placed by hand.
    } finally {
      // A session ends once a place was picked.
      sessionToken.current = null;
    }
  }

  /** Fills the address from the point, but only when nothing has been typed yet. */
  async function describe(point: google.maps.LatLngLiteral) {
    if (!geocoding || valueRef.current.address.trim()) return;
    try {
      const { results } = await new geocoding.Geocoder().geocode({ location: point, language: "id" });
      const address = results[0]?.formatted_address;
      if (address && !valueRef.current.address.trim()) onChange({ address: address.slice(0, maxLength), point });
    } catch {
      // Leave the address for the user to type.
    }
  }

  function movePin(point: google.maps.LatLngLiteral) {
    onChange({ address: valueRef.current.address, point });
    void describe(point);
  }

  function useMyLocation() {
    if (!navigator.geolocation) {
      setLocateError("Browser tidak mendukung lokasi.");
      return;
    }
    setLocating(true);
    setLocateError("");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const point = { lat: position.coords.latitude, lng: position.coords.longitude };
        movePin(point);
        setFlyTo((current) => current + 1);
        setLocating(false);
      },
      () => {
        setLocateError("Izin lokasi ditolak. Pilih lokasi lewat pencarian atau peta.");
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 15000 },
    );
  }

  const showList = open && suggestions.length > 0;

  return (
    <div className="flex flex-col">
      <label htmlFor={id} className="text-base font-bold text-ink">
        <FieldLabelText label={label} required={required} />
      </label>
      <div className="relative">
        <input
          id={id}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={showList}
          aria-controls={listId}
          aria-activedescendant={showList && highlighted >= 0 ? `${listId}-${highlighted}` : undefined}
          aria-invalid={Boolean(error) || undefined}
          autoComplete="off"
          value={value.address}
          onChange={(event) => {
            onChange({ address: event.target.value, point: value.point });
            setQuery(event.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => window.setTimeout(() => setOpen(false), 150)}
          onKeyDown={(event) => {
            if (!showList) return;
            if (event.key === "ArrowDown") {
              event.preventDefault();
              setHighlighted((current) => (current + 1) % suggestions.length);
            } else if (event.key === "ArrowUp") {
              event.preventDefault();
              setHighlighted((current) => (current <= 0 ? suggestions.length - 1 : current - 1));
            } else if (event.key === "Enter" && highlighted >= 0) {
              event.preventDefault();
              void choose(suggestions[highlighted]);
            } else if (event.key === "Escape") {
              setOpen(false);
            }
          }}
          required={required}
          maxLength={maxLength}
          placeholder={placeholder}
          autoFocus={autoFocus}
          className={inputClass}
        />
        {showList && (
          <ul id={listId} role="listbox" aria-label="Saran alamat" className="absolute inset-x-0 top-full z-30 mt-2 overflow-hidden rounded-input border border-line bg-surface p-1.5 shadow-card">
            {suggestions.map((suggestion, index) => (
              <li
                key={suggestion.id}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === highlighted}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => void choose(suggestion)}
                className={`flex cursor-pointer items-start gap-3 rounded-nav px-3 py-2.5 ${index === highlighted ? "bg-tint" : "hover:bg-soft"}`}
              >
                <MapPin className="mt-0.5 size-[18px] shrink-0 text-accent" />
                <span className="min-w-0">
                  <span className="block truncate text-[15px] font-semibold text-ink">{suggestion.main}</span>
                  {suggestion.secondary && <span className="block truncate text-small text-muted">{suggestion.secondary}</span>}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <FieldNotes error={error} helper={helper} />

      <div className="mt-4 overflow-hidden rounded-input border border-line">
        <div className="h-[220px] sm:h-[260px]">
          <Map
            mapId={mapId}
            defaultCenter={value.point ?? INDONESIA.center}
            defaultZoom={value.point ? PICKED_ZOOM : INDONESIA.zoom}
            gestureHandling="cooperative"
            disableDefaultUI
            zoomControl
            clickableIcons={false}
            onClick={(event: MapMouseEvent) => {
              if (event.detail.latLng) movePin(event.detail.latLng);
            }}
          >
            {value.point && (
              <AdvancedMarker
                position={value.point}
                draggable
                title="Titik lokasi pengerjaan"
                onDragEnd={(event) => {
                  const point = event.latLng?.toJSON();
                  if (point) movePin(point);
                }}
              />
            )}
            <FlyTo point={value.point} trigger={flyTo} />
          </Map>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-soft-blue px-4 py-3">
          <p className="min-w-0 flex-1 text-small text-ink-2">
            {value.point ? "Geser pin atau ketuk peta untuk menyesuaikan titik." : "Ketuk peta untuk menandai titik lokasi."}
          </p>
          <button type="button" onClick={useMyLocation} disabled={locating} className="btn btn-secondary min-h-10 px-4 text-meta disabled:cursor-not-allowed disabled:opacity-60">
            {locating ? <LoaderCircle className="size-4 animate-spin" /> : <LocateFixed className="size-4" />}
            Gunakan lokasi saya
          </button>
        </div>
      </div>
      {locateError && <p role="alert" className="mt-2 text-small font-semibold text-required">{locateError}</p>}
    </div>
  );
}

/** Moves the map to the point each time `trigger` changes. */
function FlyTo({ point, trigger }: { point?: google.maps.LatLngLiteral; trigger: number }) {
  const map = useMap();
  useEffect(() => {
    if (!map || !point || trigger === 0) return;
    map.panTo(point);
    map.setZoom(PICKED_ZOOM);
    // Only a new trigger moves the map, not every pin drag.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, trigger]);
  return null;
}
