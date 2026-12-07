// Exact legacy display aliases only. Never use these for routing, evidence, or embeddings.
const aliases=new Map([
 ["Electromagnetism and Earth’s magnetic field","Electromagnetism"],
 ["Electromagnetism and Earth's magnetic field","Electromagnetism"],
 ["P versus NP and why it matters","P vs NP"],
 ["Facial nerve lesions and upper versus lower motor neuron innervation","Facial Nerve Pathways"],
 ["Quantum computing: bits, qubits, and future applications","Quantum Computing"]
]);
/** @param {string} title */
export function shortTopicTitle(title){return aliases.get(title)??title;}
