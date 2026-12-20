export const orderStates=['pending','processing','approved','declined','cancelled','expired','partially_refunded','refunded','disputed','chargeback'] as const;
export type OrderState=typeof orderStates[number];
const transitions:Record<OrderState,readonly OrderState[]>={
  pending:['processing','approved','declined','cancelled','expired','partially_refunded','refunded','disputed','chargeback'],processing:['approved','declined','cancelled','expired','partially_refunded','refunded','disputed','chargeback'],
  declined:['processing','approved','cancelled','expired','partially_refunded','refunded','disputed','chargeback'],cancelled:['approved','partially_refunded','refunded','disputed','chargeback'],expired:['approved','partially_refunded','refunded','disputed','chargeback'],
  approved:['partially_refunded','refunded','disputed','chargeback'],partially_refunded:['refunded','disputed','chargeback'],
  refunded:[],disputed:['approved','partially_refunded','refunded','chargeback'],chargeback:[]
};
export function canTransition(from:OrderState,to:OrderState) {return from===to || transitions[from].includes(to);}
export function cents(value:number|string) {
  const string=String(value);if(!/^\d+(\.\d{1,2})?$/.test(string)) throw new Error('Invalid monetary precision');
  const [whole,fraction='']=string.split('.');const result=Number(whole)*100+Number(fraction.padEnd(2,'0'));
  if(!Number.isSafeInteger(result)) throw new Error('Invalid monetary amount');return result;
}
