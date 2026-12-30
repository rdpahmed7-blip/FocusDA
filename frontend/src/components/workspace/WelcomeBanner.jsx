import { useAuth } from "../../state/auth.jsx";
import { firstName } from "../../utils/format.js";
import { Button } from "../ui/Button.jsx";
import { Reveal } from "../ui/Reveal.jsx";
import { PathIllustration } from "../visuals/Illustrations.jsx";

/** Greeting that opens the workspace, one word after another. */
export function WelcomeBanner({ disabled, onStart }) {
  const { name } = useAuth().me.profile;
  return (
    <section className="welcome-card">
      <div className="welcome-text">
        <h1>
          <span>Welcome,</span> <span className="welcome-name">{firstName(name)}.</span>
        </h1>
        <p>What would you like to find out today?</p>
        <Button variant="gold" disabled={disabled} onClick={onStart}>
          New analysis
        </Button>
      </div>
      <Reveal className="welcome-visual">
        <PathIllustration />
      </Reveal>
    </section>
  );
}
