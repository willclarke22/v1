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
 const normalized=title.trim().replace(/\s+/gu,' '),chars=Array.from(normalized);
 if(chars.length<=40)return normalized;
 // Avoid silently inventing a new topic meaning. Mark display-only truncation.
 const prefix=chars.slice(0,39).join('');const boundary=prefix.lastIndexOf(' ');
 return (boundary>=20&&chars[39]!==' '?prefix.slice(0,boundary):prefix).trimEnd()+'…';
}
