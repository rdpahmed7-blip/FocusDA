import { Link } from "react-router-dom";
import { Icon } from "./Icon.jsx";
import { Spinner } from "./Spinner.jsx";

function classes(variant, block, className) {
  return `btn btn-${variant} ${block ? "btn-block" : ""} ${className}`;
}

export function Button({
  variant = "primary",
  block = false,
  loading = false,
  disabled = false,
  type = "button",
  className = "",
  children,
  ...rest
}) {
  return (
    <button
      type={type}
      className={classes(variant, block, className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? <Spinner /> : null}
      {children}
    </button>
  );
}

export function ButtonLink({
  to,
  variant = "primary",
  block = false,
  arrow = false,
  className = "",
  children,
  ...rest
}) {
  return (
    <Link to={to} className={classes(variant, block, className)} {...rest}>
      {children}
      {arrow ? <Icon name="arrow" className="btn-arrow" /> : null}
    </Link>
  );
}
