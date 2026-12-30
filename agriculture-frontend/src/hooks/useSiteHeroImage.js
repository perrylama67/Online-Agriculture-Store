import { useEffect, useState } from "react";
import { API_BASE_URL, apiRequest } from "../api.js";

function imageUrl(url) {
  return url
    ? `${API_BASE_URL}${url.startsWith("/") ? "" : "/"}${url}`
    : "";
}

export function useSiteHeroImage(heroId, defaultImage) {
  const [hero, setHero] = useState({ image: defaultImage, isCustom: false });

  useEffect(() => {
    let active = true;
    let updated = false;
    const handleHeroUpdate = (event) => {
      if (event.detail?.heroId !== heroId) {
        return;
      }

      updated = true;
      setHero({
        image: imageUrl(event.detail.heroUrl) || defaultImage,
        isCustom: Boolean(event.detail.heroUrl)
      });
    };

    window.addEventListener("site-hero-updated", handleHeroUpdate);
    apiRequest("/api/settings/heroes")
      .then(({ heroes }) => {
        if (active && !updated) {
          const url = heroes?.[heroId];
          setHero({ image: imageUrl(url) || defaultImage, isCustom: Boolean(url) });
        }
      })
      .catch((error) => {
        console.error(`Unable to load the ${heroId} hero image:`, error.message);
      });

    return () => {
      active = false;
      window.removeEventListener("site-hero-updated", handleHeroUpdate);
    };
  }, [defaultImage, heroId]);

  return hero;
}
