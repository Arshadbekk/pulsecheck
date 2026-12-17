import { ArrowUpRight } from 'lucide-react';
export function References({ title }: {
    title: string;
}) {
    return <div className="references">
    <h2>{title}</h2>
    <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC5368348/" target="_blank" rel="noreferrer">Smartphone fingertip PPG validation (2017)<ArrowUpRight size={16}/></a>
    <a href="https://www.nature.com/articles/s43856-022-00102-x" target="_blank" rel="noreferrer">Further research / Communications Medicine<ArrowUpRight size={16}/></a>
    <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC6834218/" target="_blank" rel="noreferrer">Further research / PubMed Central<ArrowUpRight size={16}/></a>
    <a href="https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia" target="_blank" rel="noreferrer">Camera browser API / MDN<ArrowUpRight size={16}/></a>
  </div>;
}
