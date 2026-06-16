import xml.etree.ElementTree as ET
import urllib.request
import re
import html
import hashlib
from flask import Flask, jsonify, render_template

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

def get_plain_text(html_str):
    # Strip HTML tags
    text = re.sub(r'<[^>]+>', ' ', html_str)
    # Clean up whitespace
    text = re.sub(r'\s+', ' ', text).strip()
    # Unescape HTML entities
    return html.unescape(text)

def fetch_and_parse_feed():
    try:
        # Fetch the feed
        req = urllib.request.Request(
            FEED_URL, 
            headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AntigravityFeedReader/1.0'}
        )
        with urllib.request.urlopen(req, timeout=10) as response:
            xml_data = response.read()
        
        # Parse XML
        root = ET.fromstring(xml_data)
        
        # Namespace map
        ns = {'atom': 'http://www.w3.org/2005/Atom'}
        
        entries = []
        for entry_node in root.findall('atom:entry', ns):
            date_str = entry_node.find('atom:title', ns).text
            updated_str = entry_node.find('atom:updated', ns).text
            
            link_node = entry_node.find("atom:link[@rel='alternate']", ns)
            link = link_node.attrib.get('href', '') if link_node is not None else ''
            
            content_node = entry_node.find('atom:content', ns)
            if content_node is None or content_node.text is None:
                continue
                
            content_html = content_node.text
            
            # Split by <h3> headings
            parts = re.split(r'<h3>(.*?)</h3>', content_html)
            
            # If the content doesn't start with <h3>, the first part is text before the first <h3>
            # Generally, the feed starts with <h3>, so parts[0] is empty.
            for i in range(1, len(parts), 2):
                update_type = parts[i].strip()
                update_body_html = parts[i+1].strip() if i+1 < len(parts) else ""
                
                plain_text = get_plain_text(update_body_html)
                
                # Create a unique ID for this update for UI referencing
                # Format: date_type_hash
                safe_date = re.sub(r'[^a-zA-Z0-9]', '_', date_str)
                safe_type = re.sub(r'[^a-zA-Z0-9]', '_', update_type)
                content_hash = hashlib.md5(plain_text.encode('utf-8')).hexdigest()[:8]
                unique_id = f"{safe_date}_{safe_type}_{content_hash}"
                
                entries.append({
                    'id': unique_id,
                    'date': date_str,
                    'updated': updated_str,
                    'type': update_type,
                    'content_html': update_body_html,
                    'content_text': plain_text,
                    'link': link
                })
        
        return entries, None
    except Exception as e:
        return [], str(e)

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/releases')
def get_releases():
    releases, error = fetch_and_parse_feed()
    if error:
        return jsonify({'error': error, 'releases': []}), 500
    return jsonify({'releases': releases})

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)
