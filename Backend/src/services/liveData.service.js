import 'dotenv/config';

/**
 * Live Data Web Search Service.
 * Primary Provider: Tavily AI Search API (using process.env.TAVILY_API_KEY)
 * Secondary Fallback: DuckDuckGo Web Search API (No API Key Required)
 */

/**
 * Performs a live web data search using Tavily API if key is available.
 */
async function searchTavily(query) {
  const apiKey = process.env.TAVILY_API_KEY;
  if (!apiKey) return null;

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 6000);

    const response = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        api_key: apiKey,
        query,
        search_depth: "basic",
        include_answer: true,
        max_results: 5,
      }),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      console.warn(`[Tavily] Search request failed with status: ${response.status}`);
      return null;
    }

    const data = await response.json();
    const results = (data.results || []).map((r) => ({
      title: r.title || "Web Result",
      url: r.url || "#",
      snippet: r.content || r.snippet || "",
    }));

    return {
      answer: data.answer || null,
      results,
      provider: "Tavily AI Search",
    };
  } catch (err) {
    console.warn("[Tavily] Search error:", err.message);
    return null;
  }
}

/**
 * Fallback live web search using DuckDuckGo Instant Answer / HTML Search API.
 */
async function searchDuckDuckGo(query) {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 6000);

    // Try DuckDuckGo Instant Answer API first
    const apiUrl = `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_redirect=1&no_html=1`;
    const response = await fetch(apiUrl, { signal: controller.signal });
    clearTimeout(timeoutId);

    if (response.ok) {
      const data = await response.json();
      const results = [];

      if (data.AbstractText) {
        results.push({
          title: data.Heading || "DuckDuckGo Abstract",
          url: data.AbstractURL || "https://duckduckgo.com",
          snippet: data.AbstractText,
        });
      }

      if (Array.isArray(data.RelatedTopics)) {
        data.RelatedTopics.forEach((topic) => {
          if (topic.Text && topic.FirstURL) {
            results.push({
              title: topic.Text.slice(0, 60) + "...",
              url: topic.FirstURL,
              snippet: topic.Text,
            });
          }
        });
      }

      if (results.length > 0) {
        return {
          answer: data.AbstractText || null,
          results: results.slice(0, 5),
          provider: "DuckDuckGo Live Search",
        };
      }
    }
  } catch (err) {
    console.warn("[DuckDuckGo API] Search error:", err.message);
  }

  // HTML Fallback for DuckDuckGo Search
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 6000);

    const htmlUrl = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`;
    const htmlRes = await fetch(htmlUrl, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      },
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (htmlRes.ok) {
      const text = await htmlRes.text();
      const results = [];

      // Extract result snippet blocks via regex matching
      const snippetRegex = /<a class="result__snippet[^>]*>([\s\S]*?)<\/a>/g;
      const titleRegex = /<a class="result__url[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g;

      let match;
      const snippets = [];
      while ((match = snippetRegex.exec(text)) !== null) {
        snippets.push(match[1].replace(/<[^>]+>/g, "").trim());
      }

      let i = 0;
      while ((match = titleRegex.exec(text)) !== null && i < 5) {
        const rawUrl = match[1];
        const cleanUrl = rawUrl.includes("uddg=")
          ? decodeURIComponent(rawUrl.split("uddg=")[1].split("&")[0])
          : rawUrl;
        const title = match[2].replace(/<[^>]+>/g, "").trim() || "Web Result";
        const snippet = snippets[i] || "";

        if (cleanUrl.startsWith("http")) {
          results.push({ title, url: cleanUrl, snippet });
          i++;
        }
      }

      if (results.length > 0) {
        return {
          answer: null,
          results,
          provider: "DuckDuckGo Live Search",
        };
      }
    }
  } catch (err) {
    console.warn("[DuckDuckGo HTML] Search error:", err.message);
  }

  return null;
}

/**
 * Real-time Wikipedia summary & entity lookup API (Free, No Key Required).
 */
async function searchWikipedia(query) {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 4000);

    const searchUrl = `https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(query)}&limit=3&namespace=0&format=json`;
    const searchRes = await fetch(searchUrl, { signal: controller.signal });
    clearTimeout(timeoutId);

    if (searchRes.ok) {
      const data = await searchRes.json();
      const titles = data[1] || [];
      const snippets = data[2] || [];
      const urls = data[3] || [];

      const results = [];
      for (let i = 0; i < titles.length; i++) {
        if (titles[i] && snippets[i] && urls[i]) {
          results.push({
            title: `Wikipedia: ${titles[i]}`,
            url: urls[i],
            snippet: snippets[i],
          });
        }
      }

      if (results.length > 0) {
        return {
          answer: snippets[0] || null,
          results,
          provider: "Wikipedia Live Knowledge Engine",
        };
      }
    }
  } catch (err) {
    console.warn("[Wikipedia] Search error:", err.message);
  }
  return null;
}

/**
 * Main Live External Data Search orchestrator.
 * Combines Tavily AI Search, Wikipedia Live Knowledge Engine, and DuckDuckGo Live Search.
 */
export async function fetchLiveData(query) {
  if (!query || typeof query !== "string" || !query.trim()) {
    return null;
  }

  const trimmedQuery = query.trim();

  // 1. Try Tavily AI Search API (if key is set)
  const tavilyResults = await searchTavily(trimmedQuery);
  if (tavilyResults && tavilyResults.results?.length > 0) {
    return tavilyResults;
  }

  // 2. Parallel fetch from Wikipedia Live Knowledge Engine & DuckDuckGo Live Search
  const [wikiResults, ddgResults] = await Promise.all([
    searchWikipedia(trimmedQuery),
    searchDuckDuckGo(trimmedQuery),
  ]);

  const combinedResults = [];
  if (wikiResults && wikiResults.results) {
    combinedResults.push(...wikiResults.results);
  }
  if (ddgResults && ddgResults.results) {
    combinedResults.push(...ddgResults.results);
  }

  if (combinedResults.length > 0) {
    const providerNames = [
      wikiResults ? "Wikipedia" : null,
      ddgResults ? "DuckDuckGo" : null,
    ]
      .filter(Boolean)
      .join(" & ");

    return {
      answer: wikiResults?.answer || ddgResults?.answer || null,
      results: combinedResults.slice(0, 6),
      provider: `${providerNames || "Live Web"} Search`,
    };
  }

  return null;
}
