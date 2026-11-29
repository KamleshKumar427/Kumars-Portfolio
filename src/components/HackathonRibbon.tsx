import awardCup from '../assets/award-cup.webp'
import { netlightAward } from '../data/recognition'
import { ProofLinks } from './RecordSlip'

export function HackathonRibbon() {
  return (
    <section id="netlight-award" className="section section--alt award-band" aria-labelledby="netlight-title">
      <div className="award-ribbon">
        <h2 id="netlight-title" className="award-ribbon-title">
          <img className="award-cup" src={awardCup} alt="" width="192" height="143" loading="lazy" />
          {netlightAward.title}
        </h2>
        <div className="award-ribbon-copy">
          <div>
            <p><strong>{netlightAward.brief}</strong> {netlightAward.question}</p>
            <p>{netlightAward.description}</p>
          </div>
          <div>
            <p>{netlightAward.contribution}</p>
            <dl className="award-cost">
              <dt>{netlightAward.cost.label}</dt>
              <dd><strong>{netlightAward.cost.estimate}</strong> ({netlightAward.cost.change})</dd>
            </dl>
          </div>
        </div>
        <ProofLinks links={netlightAward.links} />
      </div>
    </section>
  )
}
