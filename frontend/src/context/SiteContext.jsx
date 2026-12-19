import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api } from "@/lib/api";

const SiteContext = createContext(null);

export const SiteProvider = ({ children }) => {
  const [categories, setCategories] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [quote, setQuote] = useState({ open: false, initial: {} });

  const refresh = useCallback(async () => {
    try {
      const res = await api.get("/categories");
      setCategories(Array.isArray(res.data) ? res.data : []);
    } catch {
      setCategories([]);
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  const openQuote = useCallback((initial = {}) => setQuote({ open: true, initial }), []);
  const closeQuote = useCallback(() => setQuote((q) => ({ ...q, open: false })), []);

  return (
    <SiteContext.Provider value={{ categories, loaded, refresh, quote, openQuote, closeQuote }}>
      {children}
    </SiteContext.Provider>
  );
};

export const useSite = () => useContext(SiteContext);
