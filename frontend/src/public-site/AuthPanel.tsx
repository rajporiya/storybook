import { Check } from './icons';

type AuthPanelProps = {
  image: string;
  imageAlt: string;
  kicker: string;
  quote: string;
  by: string;
  points: string[];
};

/** Right-hand visual panel shared by the new Log in and Create account pages. */
export function AuthPanel({ image, imageAlt, kicker, quote, by, points }: AuthPanelProps) {
  return (
    <aside className="ps-auth-panel" aria-label="Why families love StoryBook">
      <img className="ps-auth-panel-img" src={image} alt={imageAlt} />
      <div className="ps-auth-panel-body">
        <span className="ps-auth-panel-kicker">{kicker}</span>
        <p className="ps-auth-panel-quote">“{quote}”</p>
        <span className="ps-auth-panel-by">{by}</span>
        <ul className="ps-auth-panel-list">
          {points.map((point) => (
            <li key={point}>
              <span className="ps-check-dot ps-check-dot-light" aria-hidden="true">
                <Check size={13} />
              </span>
              {point}
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}
