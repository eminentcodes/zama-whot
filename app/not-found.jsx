import { Eyeline, PrimaryLink } from '../components/ui';

export default function NotFound() {
  return <main id="main" className="wrapper py-16"><Eyeline>Off the map</Eyeline><h1 className="mt-4 font-display text-5xl">No table here.</h1><p className="my-5 text-muted">That page or round number doesn’t exist.</p><PrimaryLink href="/arena">Back to the arena</PrimaryLink></main>;
}
