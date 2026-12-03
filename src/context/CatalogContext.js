import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import API from "../api";

const CatalogContext = createContext(null);

/**
 * Shared catalog provider that deduplicates GET /products requests across
 * Navbar search, Home showcase sections, and the Products listing page.
 */
export const CatalogProvider = ({ children }) => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);
  const inflightRef = useRef(null);
  const loadedRef = useRef(false);
  const productsRef = useRef([]);

  const loadCatalog = useCallback(async ({ force = false } = {}) => {
    if (!force && loadedRef.current) {
      return productsRef.current;
    }
    if (inflightRef.current && !force) {
      return inflightRef.current;
    }

    setLoading(true);
    setError(false);

    const request = API.get("/products")
      .then((res) => {
        const list = Array.isArray(res?.data) ? res.data : [];
        productsRef.current = list;
        loadedRef.current = true;
        setProducts(list);
        setLoaded(true);
        setError(false);
        return list;
      })
      .catch((err) => {
        console.error("Failed to fetch catalog:", err);
        setError(true);
        return [];
      })
      .finally(() => {
        inflightRef.current = null;
        setLoading(false);
      });

    inflightRef.current = request;
    return request;
  }, []);

  const invalidateCatalog = useCallback(() => {
    loadedRef.current = false;
    setLoaded(false);
    loadCatalog({ force: true });
  }, [loadCatalog]);

  return (
    <CatalogContext.Provider
      value={{
        products,
        loading,
        loaded,
        error,
        loadCatalog,
        invalidateCatalog,
      }}
    >
      {children}
    </CatalogContext.Provider>
  );
};

/**
 * Hook to access shared catalog products; falls back cleanly to a local fetch
 * when a component is mounted standalone outside CatalogProvider (e.g. unit tests).
 */
export const useCatalog = ({ autoFetch = true } = {}) => {
  const ctx = useContext(CatalogContext);
  const [localProducts, setLocalProducts] = useState([]);
  const [localLoading, setLocalLoading] = useState(Boolean(autoFetch));
  const [localError, setLocalError] = useState(false);

  const fetchStandaloneCatalog = useCallback(async () => {
    try {
      setLocalLoading(true);
      setLocalError(false);
      const res = await API.get("/products");
      const list = Array.isArray(res?.data) ? res.data : [];
      setLocalProducts(list);
      return list;
    } catch (err) {
      console.error("Catalog fetch error:", err);
      setLocalError(true);
      return [];
    } finally {
      setLocalLoading(false);
    }
  }, []);

  useEffect(() => {
    if (ctx) {
      if (autoFetch && !ctx.loaded && !ctx.loading && !ctx.error) {
        ctx.loadCatalog();
      }
      return;
    }

    if (!autoFetch) return;
    let active = true;
    setLocalLoading(true);
    setLocalError(false);

    API.get("/products")
      .then((res) => {
        if (!active) return;
        setLocalProducts(Array.isArray(res?.data) ? res.data : []);
      })
      .catch((err) => {
        console.error("Catalog fetch error:", err);
        if (!active) return;
        setLocalError(true);
        setLocalProducts([]);
      })
      .finally(() => {
        if (active) setLocalLoading(false);
      });

    return () => {
      active = false;
    };
  }, [ctx, autoFetch]);

  const ctxLoad = ctx?.loadCatalog;
  const ctxInvalidate = ctx?.invalidateCatalog;

  const ctxRefetch = useCallback(() => {
    return ctxLoad ? ctxLoad({ force: true }) : Promise.resolve([]);
  }, [ctxLoad]);

  if (ctx) {
    return {
      products: ctx.products,
      loading: ctx.loading,
      loaded: ctx.loaded,
      error: ctx.error,
      loadCatalog: ctxLoad,
      refetch: ctxRefetch,
      invalidateCatalog: ctxInvalidate,
    };
  }

  return {
    products: localProducts,
    loading: localLoading,
    loaded: !localLoading,
    error: localError,
    loadCatalog: fetchStandaloneCatalog,
    refetch: fetchStandaloneCatalog,
    invalidateCatalog: () => {},
  };
};
