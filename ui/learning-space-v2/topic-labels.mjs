// Display-only aliases and bounded fallback. Never use these for routing, evidence, or embeddings.
const aliases=new Map([
 ["Electromagnetism and Earth’s magnetic field","Electromagnetism"],
 ["Electromagnetism and Earth's magnetic field","Electromagnetism"],
 ["P versus NP and why it matters","P vs NP"],
 ["Facial nerve lesions and upper versus lower motor neuron innervation","Facial Nerve Pathways"],
 ["Quantum computing: bits, qubits, and future applications","Quantum Computing"],
 ["Facial nerve lesions and upper vs. lower motor neuron innervation","Facial Motor Pathways"],
 ["The three categories of cash flow","Cash Flow"],
 ["3D anatomy and movement of the larynx","Laryngeal Anatomy"],
 ["Pivoting and unpivoting data in Power Query","Power Query Transformations"],
 ["Building number sense and connecting equations, graphs, and real-world applications","Mathematical Intuition"]
]);
/** @param {string} title */
export function shortTopicTitle(title){
 const known=aliases.get(title);if(known)return known;
 const original=title.trim().replace(/\s+/gu,' ');
 const clean=original.replace(/^(?:please |can you |could you )?(?:explain |tell me about |help me understand )/i,'')
  .replace(/^(?:what(?:['’]s| is| are)|how (?:does|do)|why (?:does|do|is|are))\s+/i,'')
  .replace(/^(?:the )?(?:difference|relationship|connection|distinction) between\s+/i,'')
  .replace(/[?!]+$/,'').replace(/\s+(?:and|or|of|the|in|to|with|for|a|an|between|vs\.?|from|on)$/i,'').trim();
 let label=clean||original;
 if(/\bsine\b/i.test(label)&&/\bcos(?:ine)?\b/i.test(label)&&/^(?:sine|cos(?:ine)?) (?:and|vs\.?|versus) (?:sine|cos(?:ine)?)$/i.test(label))return 'Sine & Cosine';
 const parts=label.split(' ');
 if(parts.length>5||Array.from(label).length>56){
  let prefix='';
  for(const part of parts.slice(0,5)){
   if(Array.from(prefix+' '+part).length>30)break;
   prefix+=(prefix?' ':'')+part;
  }
  label=(prefix||Array.from(label).slice(0,28).join('')).replace(/[,:;\s]+$/,'').replace(/\s+(?:and|or|of|the|in|to|with|for|a|an|between|from|on)$/i,'')+'…';
 }
 return label;
}
