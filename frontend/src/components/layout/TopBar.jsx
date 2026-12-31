import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { site } from "../../content/site.js";
import { useAuth } from "../../state/auth.jsx";
import { nextFarewell } from "../../utils/farewell.js";
import { Drawer } from "../ui/Drawer.jsx";
import { Icon } from "../ui/Icon.jsx";
import { Logo } from "../ui/Logo.jsx";
import { Menu } from "../ui/Menu.jsx";
import { NavLinks } from "./NavLinks.jsx";
import { NavSections } from "./NavSections.jsx";

/**
 * W1: navy bar of the signed-in areas. Its links move into a drawer on small screens; an area
 * with a `title` has them in a sidebar instead, grouped in `sections`. `children` stand beside the
 * profile menu.
 */
export function TopBar({ home, title, links, sections, profileLink, children }) {
  const { me, signOut } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  const logOut = async () => {
    const farewell = nextFarewell({
      name: me.profile.name || title,
      admin: me.profile.role === "admin",
    });
    await signOut(farewell);
    navigate(site.goodbye.path, { replace: true, state: farewell });
  };

  const account = (
    <>
      {profileLink ? (
        <Link to={profileLink} onClick={close}>
          Profile
        </Link>
      ) : null}
      <button type="button" onClick={logOut}>
        Log out
      </button>
    </>
  );

  return (
    <header className={`top-bar ${title ? "top-bar-admin" : ""}`}>
      <Link className="logo-link" to={home}>
        <Logo light />
      </Link>
      {title ? (
        <p className="top-bar-title">{title}</p>
      ) : (
        <nav className="top-bar-nav" aria-label="Main">
          <NavLinks links={links} />
        </nav>
      )}
      <div className="top-bar-end">
        {children}
        <div className="top-bar-profile">
          <Menu label={me.profile.name || title} icon="user" className="top-bar-button">
            {account}
          </Menu>
        </div>
        <button
          type="button"
          className="icon-button top-bar-toggle"
          aria-label="Open menu"
          aria-expanded={open}
          onClick={() => setOpen(true)}
        >
          <Icon name="menu" size={24} />
        </button>
      </div>
      <Drawer open={open} label="Menu" onClose={close}>
        <nav className="drawer-nav" aria-label="Main">
          {sections ? (
            <NavSections sections={sections} onClick={close} />
          ) : (
            <NavLinks links={links} onClick={close} />
          )}
          {account}
        </nav>
      </Drawer>
    </header>
  );
}
