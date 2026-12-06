import { nextPlanOccurrence, planOccurrences, rolledPlan } from '@/utils/plans';

const at = (m: number, d: number, h = 18) => new Date(2026, m - 1, d, h);

describe('nextPlanOccurrence', () => {
  it('steps weekly, fortnightly and monthly from the anchor, keeping the time', () => {
    expect(nextPlanOccurrence(at(10, 4), 'weekly', at(10, 7, 0))).toEqual(at(10, 11));
    expect(nextPlanOccurrence(at(10, 4), 'biweekly', at(10, 7, 0))).toEqual(at(10, 18));
    expect(nextPlanOccurrence(at(10, 4), 'monthly', at(10, 7, 0))).toEqual(at(11, 4));
  });

  it('returns the anchor when it is already on or after the day', () => {
    expect(nextPlanOccurrence(at(10, 7), 'weekly', at(10, 7, 0))).toEqual(at(10, 7));
  });

  it('keeps monthly plans on the 31st after shorter months', () => {
    expect(nextPlanOccurrence(new Date(2026, 0, 31, 9), 'monthly', new Date(2026, 2, 1))).toEqual(
      new Date(2026, 2, 31, 9),
    );
  });
});

describe('rolledPlan', () => {
  it('moves a passed recurring plan to its next occurrence', () => {
    const rolled = rolledPlan({ at: at(9, 27).toISOString(), type: 'called', repeat: 'weekly' }, at(10, 7, 9));
    expect(rolled).toEqual({ at: at(10, 11).toISOString(), type: 'called', repeat: 'weekly' });
  });

  it('leaves today, future and one-off plans alone', () => {
    expect(rolledPlan({ at: at(10, 7, 6).toISOString(), type: 'met', repeat: 'weekly' }, at(10, 7, 20))).toBeUndefined();
    expect(rolledPlan({ at: at(10, 1).toISOString(), type: 'met' }, at(10, 7))).toBeUndefined();
  });
});

describe('planOccurrences', () => {
  it('lists upcoming occurrences for recurring plans only', () => {
    expect(planOccurrences({ at: at(10, 4).toISOString(), type: 'video', repeat: 'weekly' }, 3)).toEqual([
      at(10, 4),
      at(10, 11),
      at(10, 18),
    ]);
    expect(planOccurrences({ at: at(10, 4).toISOString(), type: 'video' }, 3)).toEqual([at(10, 4)]);
  });
});
