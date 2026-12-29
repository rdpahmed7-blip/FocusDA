import { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { useAuth } from "../../state/auth.jsx";
import { Drawer } from "../ui/Drawer.jsx";
import { Icon } from "../ui/Icon.jsx";
import { Logo } from "../ui/Logo.jsx";
import { Menu } from "../ui/Menu.jsx";

/** Navy bar of the signed-in areas; it collapses into a menu on small screens. */
export function TopBar({ home, links, profileLink }) {
  const { me, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  const navigation = links.map(({ to, label }) => (
    <NavLink key={to} to={to} onClick={close}>
      {label}
    </NavLink>
  ));
  const account = (
    <>
      {profileLink ? (
        <Link to={profileLink} onClick={close}>
          Profile
        </Link>
      ) : null}
      <button type="button" onClick={signOut}>
        Log out
      </button>
    </>
  );

  return (
    <header className="top-bar">
      <Link className="logo-link" to={home}>
        <Logo light />
      </Link>
      <nav className="top-bar-nav" aria-label="Main">
        {navigation}
      </nav>
      <div className="top-bar-profile">
        <Menu label={me.profile.name} icon="user" className="top-bar-button">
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
      <Drawer open={open} label="Menu" onClose={close}>
        <nav className="drawer-nav" aria-label="Main">
          {navigation}
          {account}
        </nav>
      </Drawer>
    </header>
  );
}
