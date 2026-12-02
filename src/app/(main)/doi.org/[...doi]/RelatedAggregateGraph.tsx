import React from 'react'
import Container from 'react-bootstrap/Container'
import Col from 'react-bootstrap/Col'
import { GraphData, getRelatedWorksGraph } from 'src/data/queries/relatedWorks'
import LazyForceDirectedGraph from 'src/components/ForceDirectedGraph/LazyForceDirectedGraph'
import EmptyChart from 'src/components/EmptyChart/EmptyChart'
import styles from "./RelatedAggregateGraph.module.scss"

interface Props {
  doi: string
  isBot?: boolean
  isEmbed?: boolean
}

interface FetchResult {
  data: GraphData;
  timedOut: boolean;
}

async function fetchRelatedWorksGraphWithTimeout(doi: string, timeoutDuration: number): Promise<FetchResult> {
  try {
    // Abort the request itself on timeout, rather than leaving it running.
    const data = await getRelatedWorksGraph(doi, AbortSignal.timeout(timeoutDuration));
    return { data, timedOut: false };
  } catch (error) {
    // getRelatedWorksGraph only rejects when aborted by the timeout
    return { data: { nodes: [], links: [] }, timedOut: true };
  }
}

export default async function RelatedAggregateGraph(props: Props) {
  const { doi, isBot = false, isEmbed = false } = props
  if (isBot) return null

  // The page's DOI lookup (DOI_SERVER_TIMEOUT_MS) runs before this, and both
  // must finish inside the Vercel function maxDuration (16s, see vercel.json).
  const timeoutDuration = 6000;
  const { data, timedOut } = await fetchRelatedWorksGraphWithTimeout(doi, timeoutDuration);

  const titleText = "Connections"
  const timedOutTitle = "Timed Out"
  const emptyTitleText = "No connections"
  const timedOutHelpText = "The Connections graph timed out, possibly due to a large number of related works."
  const helpText = 'The “relatedIdentifier” and “resourceTypeGeneral” fields in the metadata of the primary DOI and related work DOIs were used to generate this graph.'
  const explanitoryText = "The network graph visualizes the connections among the primary DOI and its related works, grouped by work type. It shows the number of instances of each work type, and hovering over a connection reveals the number of links between any two types."
  const learnMoreLink = "https://support.datacite.org/docs/works-in-datacite-commons#connections"
  const graphExists = data.nodes.length > 0;

  let innerGraph = <EmptyChart title={emptyTitleText} />
  if (graphExists) {
    innerGraph = <LazyForceDirectedGraph
      titleText={titleText}
      nodes={data.nodes}
      links={data.links}
      tooltipText={helpText}
      isEmbed={isEmbed}
    />;
  } else if (timedOut) {
    innerGraph = <EmptyChart title={timedOutTitle}>
      <p className={styles.explanitoryText}>{timedOutHelpText}</p>
    </EmptyChart>
  }


  return (<Container fluid className={isEmbed ? "mt-2" : "mt-2 mb-5"}>
    <Col md={{ offset: isEmbed ? 0 : 3 }} className="panel panel-transparent">
      <div className="panel-body">
        {innerGraph}
        {graphExists &&
            <div className={`${styles.explanitoryText} secondary`}>
            {explanitoryText}{' '}
            <a href={learnMoreLink} target="_blank" rel="noopener noreferrer">
              Learn more...
            </a>
          </div>
        }
      </div>
    </Col>
  </Container>)
}
