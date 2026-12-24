import { roleHome } from "../lib/roleHome";
import { useState } from "react";
import { clearStoredToken } from "../lib/api";
import { LogOut, Heart, ShoppingBag, Search, Menu, X } from "lucide-react";
import type { AuthUser } from "../lib/api";
import { OrmoLogo } from "./OrmoLogo";

type Props = {
  currentUser: AuthUser | null;
  categories: string[];
  saved: number;
  count: number;
  browse: (category?: string, section?: string, query?: string) => void;
};

export default function Navigation({
  currentUser,
  categories,
  saved,
  count,
  browse,
}: Props) {
  const [expanded, setExpanded] = useState(false);
  function choose(category = "", section = "") {
    setExpanded(false);
    browse(category, section);
    if (section === "Search")
      document.getElementById("find")?.focus({ preventScroll: true });
  }
  return (
    <header
      onKeyDown={(e) => {
        if (e.key === "Escape") setExpanded(false);
      }}
    >
      <a
        className="brand"
        href="/"
        onClick={() => setExpanded(false)}
        aria-label="ORMO home"
      >
        <OrmoLogo size="md" />
      </a>
      <nav aria-label="Shop">
        <button onClick={() => choose()}>Shop all</button>
        <button
          aria-expanded={expanded}
          aria-controls="departments"
          onClick={() => setExpanded(!expanded)}
          aria-label="Categories"
        >
          {expanded ? <X size={18} /> : <Menu size={18} />}
          <span>Categories</span>
        </button>
        {categories.slice(0, 2).map((c) => (
          <button key={c} onClick={() => choose(c)}>
            {c}
          </button>
        ))}
      </nav>
      <div className="actions">
        <button aria-label="Search" onClick={() => choose("", "Search")}>
          <Search />
        </button>
        <button
          aria-label={"Wishlist " + saved}
          onClick={() => location.assign("/wishlist")}
        >
          <Heart />
          {saved > 0 && <b>{saved}</b>}
        </button>
        <button
          aria-label={"Bag " + count}
          onClick={() => location.assign("/cart")}
        >
          <ShoppingBag />
          {count > 0 && <b>{count}</b>}
        </button>
        {currentUser ? (
          <>
            <a title="Profile" href={roleHome(currentUser.role)}>
              {currentUser.name || currentUser.fullName || currentUser.role}
            </a>
            <button
              aria-label="Logout"
              title="Logout"
              onClick={() => {
                clearStoredToken();
                location.replace("/login");
              }}
            >
              <LogOut size={19} />
            </button>
          </>
        ) : (
          <a href="/login">Login</a>
        )}
      </div>
      <div id="departments" hidden={!expanded}>
        <button onClick={() => choose()}>Shop all</button>
        {categories.map((c) => (
          <button key={c} onClick={() => choose(c)}>
            {c}
          </button>
        ))}
      </div>
    </header>
  );
}
