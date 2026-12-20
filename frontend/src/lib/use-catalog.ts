"use client";

import { useCallback, useEffect, useState } from "react";
import type { CatalogResponse } from "@swasthya/shared";
import { api, errorMessage } from "./api";

let cachedCatalog: CatalogResponse | null = null;
let inflight: Promise<CatalogResponse> | null = null;

async function fetchCatalog(force = false): Promise<CatalogResponse> {
  if (cachedCatalog && !force) return cachedCatalog;
  if (inflight && !force) return inflight;
  inflight = api
    .get<CatalogResponse>("/catalog")
    .then((result) => {
      cachedCatalog = result.data;
      return result.data;
    })
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

export function invalidateCatalog(): void {
  cachedCatalog = null;
}

export function useCatalog() {
  const [catalog, setCatalog] = useState<CatalogResponse | null>(cachedCatalog);
  const [loading, setLoading] = useState(!cachedCatalog);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    let active = true;
    if (cachedCatalog && nonce === 0) {
      setCatalog(cachedCatalog);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    fetchCatalog(nonce > 0)
      .then((data) => {
        if (active) setCatalog(data);
      })
      .catch((cause) => {
        if (active) setError(errorMessage(cause));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [nonce]);

  const reload = useCallback(() => {
    invalidateCatalog();
    setNonce((value) => value + 1);
  }, []);

  return { catalog, loading, error, reload };
}
