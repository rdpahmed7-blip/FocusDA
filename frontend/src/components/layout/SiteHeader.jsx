import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { site } from "../../content/site.js";
import { useUnderline } from "../../hooks/useUnderline.js";
import { ButtonLink } from "../ui/Button.jsx";
import { Drawer } from "../ui/Drawer.jsx";
import { Icon } from "../ui/Icon.jsx";
import { Logo } from "../ui/Logo.jsx";

const CONDENSE_AFTER_PX = 40;

export function SiteHeader() {
  const { links, login, signup } = site.header;
  const { pathname } = useLocation();
  const [navRef, underline] = useUnderline('[aria-current="page"]', pathname);
  const [condensed, setCondensed] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setCondensed(window.scrollY > CONDENSE_AFTER_PX);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const closeMenu = () => setMenuOpen(false);
  const navLinks = links.map((link) => (
    <NavLink key={link.to} to={link.to} onClick={closeMenu}>
      {link.label}
    </NavLink>
  ));

  return (
    <header className={`site-header ${condensed ? "site-header-condensed" : ""}`}>
      <div className="site-header-inner">
        <Link className="logo-link" to="/">
          <Logo />
        </Link>
        <nav ref={navRef} className="site-nav" aria-label="Main">
          {navLinks}
          <span className="tab-underline" style={underline} aria-hidden="true" />
        </nav>
        <div className="site-header-actions">
          <Link className="site-login" to={login.to}>
            {login.label}
          </Link>
          <ButtonLink to={signup.to}>{signup.label}</ButtonLink>
        </div>
        <button
          type="button"
          className="icon-button site-menu-button"
          aria-label="Open menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen(true)}
        >
          <Icon name="menu" size={24} />
        </button>
      </div>
      <Drawer open={menuOpen} label="Menu" onClose={closeMenu}>
        <nav className="drawer-nav" aria-label="Main">
          {navLinks}
          <NavLink to={login.to} onClick={closeMenu}>
            {login.label}
          </NavLink>
          <ButtonLink to={signup.to} block onClick={closeMenu}>
            {signup.label}
          </ButtonLink>
        </nav>
      </Drawer>
    </header>
  );
}
