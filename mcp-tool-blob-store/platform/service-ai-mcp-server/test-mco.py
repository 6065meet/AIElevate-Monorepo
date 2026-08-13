#!/usr/bin/env python3
"""
Test MCP PDF Tools with Full Base64 Data
"""

import requests
import json
import base64
import time

class MCPPDFTester:
    def __init__(self, host="localhost", port=8000):
        self.base_url = f"http://{host}:{port}"
        self.mcp_url = f"{self.base_url}/mcp"
        self.session_id = None
        self.request_id = 1
        self.headers = {
            "Content-Type": "application/json",
            "Accept": "application/json, text/event-stream"
        }
    
    def get_request_id(self):
        self.request_id += 1
        return self.request_id
    
    def initialize_session(self):
        """Initialize MCP session"""
        payload = {
            "jsonrpc": "2.0",
            "id": self.get_request_id(),
            "method": "initialize",
            "params": {
                "protocolVersion": "2024-11-05",
                "capabilities": {"tools": {}},
                "clientInfo": {"name": "pdf-tester", "version": "1.0.0"}
            }
        }
        
        response = requests.post(self.mcp_url, headers=self.headers, json=payload, timeout=10)
        
        if response.status_code == 200:
            self.session_id = response.headers.get('mcp-session-id')
            if self.session_id:
                self.headers['Mcp-Session-Id'] = self.session_id
                return True
        return False
    
    def send_initialized(self):
        """Send initialized notification"""
        if not self.session_id:
            return False
        
        payload = {"jsonrpc": "2.0", "method": "notifications/initialized"}
        response = requests.post(self.mcp_url, headers=self.headers, json=payload, timeout=10)
        return response.status_code in [200, 202]
    
    def call_tool(self, tool_name, arguments):
        """Call a tool via MCP"""
        payload = {
            "jsonrpc": "2.0",
            "id": self.get_request_id(),
            "method": "tools/call",
            "params": {
                "name": tool_name,
                "arguments": arguments
            }
        }
        
        response = requests.post(self.mcp_url, headers=self.headers, json=payload, timeout=30)
        
        if response.status_code == 200:
            # Parse SSE response
            lines = response.text.strip().split('\n')
            for line in lines:
                if line.startswith('data:'):
                    data = line[5:].strip()
                    if data:
                        try:
                            result = json.loads(data)
                            if 'result' in result:
                                tool_result = result['result']
                                if 'content' in tool_result:
                                    for item in tool_result['content']:
                                        if item.get('type') == 'text':
                                            try:
                                                return json.loads(item.get('text', '{}'))
                                            except json.JSONDecodeError:
                                                return {"text": item.get('text', '')}
                                return tool_result
                            return result
                        except json.JSONDecodeError:
                            continue
        return None
    
    def test_full_base64(self, pdf_base64):
        """Test with FULL base64 data (not truncated)"""
        print("\n" + "="*80)
        print("TESTING WITH FULL BASE64 DATA")
        print("="*80)
        
        # Initialize session
        if not self.initialize_session():
            print("❌ Failed to initialize session")
            return
        
        if not self.send_initialized():
            print("⚠️ Initialized notification may have failed")
        
        print(f"📊 Base64 data: {len(pdf_base64):,} chars")
        print(f"📊 Estimated PDF size: {int(len(pdf_base64) * 0.75):,} bytes")
        
        # Test 1: read_pdf_text with full base64
        print("\n" + "="*60)
        print("TEST 1: read_pdf_text with FULL pdf_base64")
        print("="*60)
        
        result = self.call_tool("read_pdf_text", {"pdf_base64": pdf_base64})
        self.print_result(result, "full_base64")
        
        # Test 2: read_pdf_text with full bytes
        print("\n" + "="*60)
        print("TEST 2: read_pdf_text with FULL pdf_bytes")
        print("="*60)
        
        result = self.call_tool("read_pdf_text", {"pdf_bytes": pdf_base64})
        self.print_result(result, "full_bytes")
        
        # Test 3: get_pdf_info with full base64
        print("\n" + "="*60)
        print("TEST 3: get_pdf_info with FULL pdf_base64")
        print("="*60)
        
        result = self.call_tool("get_pdf_info", {"pdf_base64": pdf_base64})
        self.print_result(result, "full_base64")
        
        # Test 4: analyze_pdf_structure with full base64
        print("\n" + "="*60)
        print("TEST 4: analyze_pdf_structure with FULL pdf_base64")
        print("="*60)
        
        result = self.call_tool("analyze_pdf_structure", {"pdf_base64": pdf_base64})
        self.print_result(result, "full_base64")
        
        # Test 5: Test with page_range
        print("\n" + "="*60)
        print("TEST 5: read_pdf_text with page_range")
        print("="*60)
        
        result = self.call_tool("read_pdf_text", {
            "pdf_base64": pdf_base64,
            "page_range": {"start": 1, "end": 1}  # Just first page
        })
        self.print_result(result, "base64_with_pagerange")
    
    def print_result(self, result, test_name):
        """Print tool result"""
        if not result:
            print(f"❌ No result for {test_name}")
            return
        
        if isinstance(result, dict):
            if result.get("success"):
                print(f"✅ SUCCESS: {test_name}")
                print(f"   Input type: {result.get('input_type')}")
                
                if 'total_pages' in result:
                    print(f"   Total pages: {result.get('total_pages')}")
                
                if 'pages_processed' in result:
                    print(f"   Pages processed: {result.get('pages_processed')}")
                
                if 'combined_text' in result:
                    text = result['combined_text']
                    print(f"   Text extracted: {len(text):,} chars, {len(text.split()):,} words")
                    if text:
                        # Show first 3 lines
                        lines = text.split('\n')[:3]
                        for i, line in enumerate(lines, 1):
                            if line.strip():
                                print(f"   Line {i}: {line[:100]}{'...' if len(line) > 100 else ''}")
                
                if 'document_stats' in result:
                    stats = result['document_stats']
                    print(f"   Document stats:")
                    for key, value in stats.items():
                        if value:
                            print(f"     - {key}: {value}")
                
                if 'pdf_metadata' in result:
                    metadata = result['pdf_metadata']
                    print(f"   Metadata:")
                    for key, value in metadata.items():
                        if value:
                            print(f"     - {key}: {value[:50]}")
                
                if 'content_analysis' in result:
                    analysis = result['content_analysis']
                    print(f"   Content analysis:")
                    for key, value in analysis.items():
                        if value:
                            print(f"     - {key}: {value}")
                
            else:
                print(f"❌ FAILED: {test_name}")
                print(f"   Error: {result.get('error', 'Unknown error')}")
        else:
            print(f"📄 Raw result ({test_name}): {str(result)[:200]}...")


def download_and_test():
    """Download PDF and run tests"""
    print("MCP PDF Tools Tester - Full Base64 Test")
    print("=" * 60)
    
    # Azure blob URL with SAS token
    azure_url = "https://lucsa.blob.core.windows.net/nextgen-claim-pdf/832a7295-b6b1-47bd-b6e5-17a693e1f489.pdf?sp=r&st=2025-12-05T07:22:16Z&se=2026-12-05T15:37:16Z&spr=https&sv=2024-11-04&sr=c&sig=9PQFx6562uiP%2BDRaWsJJcOCsEypApGRs7iAsfYTx0XI%3D"
    
    print(f"\n📥 Downloading PDF from Azure...")
    print(f"URL: {azure_url[:80]}...")
    
    try:
        response = requests.get(azure_url, timeout=30)
        response.raise_for_status()
        
        pdf_bytes = response.content
        pdf_base64 = base64.b64encode(pdf_bytes).decode('utf-8')
        
        print(f"✅ Downloaded {len(pdf_bytes):,} bytes")
        print(f"✅ Base64 length: {len(pdf_base64):,} characters")
        
        # Verify it's a valid PDF
        if pdf_bytes[:4] == b'%PDF':
            print(f"✅ Valid PDF header detected")
        else:
            print(f"⚠️ Unexpected file header: {pdf_bytes[:20]}")
        
        # Create tester and run tests
        tester = MCPPDFTester()
        tester.test_full_base64(pdf_base64)
        
    except Exception as e:
        print(f"❌ Download failed: {e}")
        return


def test_with_local_file():
    """Alternative: Test with a local PDF file"""
    print("\n" + "="*80)
    print("ALTERNATIVE: Test with local PDF file")
    print("="*80)
    
    file_path = input("\nEnter path to local PDF file: ").strip()
    
    if not file_path:
        print("❌ No file path provided")
        return
    
    try:
        with open(file_path, 'rb') as f:
            pdf_bytes = f.read()
            pdf_base64 = base64.b64encode(pdf_bytes).decode('utf-8')
        
        print(f"✅ Loaded {len(pdf_bytes):,} bytes from {file_path}")
        
        # Create tester and run tests
        tester = MCPPDFTester()
        tester.test_full_base64(pdf_base64)
        
    except Exception as e:
        print(f"❌ Failed to read file: {e}")


def main():
    """Main menu"""
    print("MCP PDF Tools Testing Suite")
    print("=" * 50)
    
    while True:
        print("\n📋 TEST OPTIONS:")
        print("1. Test with Azure blob URL (download and test)")
        print("2. Test with local PDF file")
        print("3. Exit")
        
        choice = input("\nSelect option (1-3): ").strip()
        
        if choice == "1":
            download_and_test()
        
        elif choice == "2":
            test_with_local_file()
        
        elif choice == "3":
            print("Exiting...")
            break
        
        else:
            print("Invalid choice")


if __name__ == "__main__":
    main()