import { createServerFn } from "@tanstack/react-start";
import {
  searchLibraries,
  getLibraryBySlug,
  buildLibrarySearchUrl,
  type Library,
} from "./library-data";
import { requireAuth } from "./auth-guard";

/**
 * Search for libraries by name, city, state, or system.
 * Returns matching libraries from the static dataset.
 */
export const findLibraries = createServerFn()
  .validator((data: { query: string }) => {
    const q = data.query?.trim() ?? "";
    return { query: q };
  })
  .handler(async ({ data }): Promise<Library[]> => {
    await requireAuth();
    return searchLibraries(data.query);
  });

/**
 * Get a direct OPAC search URL for a specific library and book.
 * Returns the URL that the user can open in a new tab.
 */
export const getLibrarySearchUrl = createServerFn()
  .validator(
    (data: { librarySlug: string; title: string; author?: string }) => {
      if (!data.librarySlug?.trim()) throw new Error("librarySlug is required.");
      if (!data.title?.trim()) throw new Error("title is required.");
      return data;
    },
  )
  .handler(async ({ data }) => {
    await requireAuth();
    const library = getLibraryBySlug(data.librarySlug);
    if (!library) return null;

    const url = buildLibrarySearchUrl(library, data.title, data.author);
    return { library, url };
  });

/**
 * Get a library by slug. Useful for pre-filling the library search.
 */
export const getLibrary = createServerFn()
  .validator((data: { slug: string }) => {
    if (!data.slug?.trim()) throw new Error("slug is required.");
    return data;
  })
  .handler(async ({ data }) => {
    const library = getLibraryBySlug(data.slug);
    return library ?? null;
  });
