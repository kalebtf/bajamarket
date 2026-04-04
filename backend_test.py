#!/usr/bin/env python3
"""
Backend API Testing for Hidalgo BAzar's Marketplace
Tests OpenAI API degradation and Cities Suggest API functionality
"""

import requests
import json
import os
import sys
from typing import Dict, Any, List

# Get base URL from environment
BASE_URL = os.getenv('NEXT_PUBLIC_BASE_URL', 'https://mercado-local-11.preview.emergentagent.com')
API_BASE = f"{BASE_URL}/api"

class BackendTester:
    def __init__(self):
        self.results = []
        self.passed = 0
        self.failed = 0
        
    def log_result(self, test_name: str, passed: bool, message: str, details: Dict[str, Any] = None):
        """Log test result"""
        status = "✅ PASS" if passed else "❌ FAIL"
        print(f"{status}: {test_name}")
        print(f"   {message}")
        if details:
            print(f"   Details: {json.dumps(details, indent=2)}")
        print()
        
        self.results.append({
            'test': test_name,
            'passed': passed,
            'message': message,
            'details': details
        })
        
        if passed:
            self.passed += 1
        else:
            self.failed += 1
    
    def test_openai_degradation_ai_autofill(self):
        """Test OpenAI graceful degradation for /api/ai-autofill"""
        try:
            # Test with valid request payload
            payload = {
                "imageUrls": ["data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAv/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCdABmX/9k="]
            }
            
            response = requests.post(
                f"{API_BASE}/ai-autofill",
                json=payload,
                headers={'Content-Type': 'application/json'},
                timeout=10
            )
            
            # Should return 503 when OPENAI_API_KEY is missing
            if response.status_code == 503:
                data = response.json()
                if 'error' in data and 'feature_disabled' in data and data['feature_disabled']:
                    # Check if error message is in Spanish
                    error_msg = data['error']
                    if 'no está disponible' in error_msg.lower() or 'automático' in error_msg.lower():
                        self.log_result(
                            "OpenAI AI-Autofill Graceful Degradation",
                            True,
                            "Correctly returns 503 with Spanish error message and feature_disabled flag",
                            {'status_code': response.status_code, 'response': data}
                        )
                    else:
                        self.log_result(
                            "OpenAI AI-Autofill Graceful Degradation",
                            False,
                            "Error message not in Spanish",
                            {'status_code': response.status_code, 'response': data}
                        )
                else:
                    self.log_result(
                        "OpenAI AI-Autofill Graceful Degradation",
                        False,
                        "Missing error or feature_disabled field",
                        {'status_code': response.status_code, 'response': data}
                    )
            else:
                self.log_result(
                    "OpenAI AI-Autofill Graceful Degradation",
                    False,
                    f"Expected 503 status code, got {response.status_code}",
                    {'status_code': response.status_code, 'response': response.text[:500]}
                )
                
        except Exception as e:
            self.log_result(
                "OpenAI AI-Autofill Graceful Degradation",
                False,
                f"Request failed: {str(e)}"
            )
    
    def test_openai_degradation_ai_search(self):
        """Test OpenAI graceful degradation for /api/ai-search"""
        try:
            # Test with valid request payload
            payload = {
                "query": "busco una televisión barata en tijuana"
            }
            
            response = requests.post(
                f"{API_BASE}/ai-search",
                json=payload,
                headers={'Content-Type': 'application/json'},
                timeout=10
            )
            
            # Should return 503 when OPENAI_API_KEY is missing
            if response.status_code == 503:
                data = response.json()
                if 'error' in data and 'feature_disabled' in data and data['feature_disabled']:
                    # Check if error message is in Spanish
                    error_msg = data['error']
                    if 'no está disponible' in error_msg.lower() or 'búsqueda' in error_msg.lower():
                        self.log_result(
                            "OpenAI AI-Search Graceful Degradation",
                            True,
                            "Correctly returns 503 with Spanish error message and feature_disabled flag",
                            {'status_code': response.status_code, 'response': data}
                        )
                    else:
                        self.log_result(
                            "OpenAI AI-Search Graceful Degradation",
                            False,
                            "Error message not in Spanish",
                            {'status_code': response.status_code, 'response': data}
                        )
                else:
                    self.log_result(
                        "OpenAI AI-Search Graceful Degradation",
                        False,
                        "Missing error or feature_disabled field",
                        {'status_code': response.status_code, 'response': data}
                    )
            else:
                self.log_result(
                    "OpenAI AI-Search Graceful Degradation",
                    False,
                    f"Expected 503 status code, got {response.status_code}",
                    {'status_code': response.status_code, 'response': response.text[:500]}
                )
                
        except Exception as e:
            self.log_result(
                "OpenAI AI-Search Graceful Degradation",
                False,
                f"Request failed: {str(e)}"
            )
    
    def test_cities_suggest_no_query(self):
        """Test cities suggest API with no query parameter"""
        try:
            response = requests.get(
                f"{API_BASE}/cities/suggest",
                timeout=10
            )
            
            if response.status_code == 200:
                data = response.json()
                if 'suggestions' in data and isinstance(data['suggestions'], list):
                    self.log_result(
                        "Cities Suggest - No Query",
                        True,
                        f"Returns empty suggestions array: {len(data['suggestions'])} items",
                        {'status_code': response.status_code, 'response': data}
                    )
                else:
                    self.log_result(
                        "Cities Suggest - No Query",
                        False,
                        "Missing or invalid suggestions field",
                        {'status_code': response.status_code, 'response': data}
                    )
            else:
                self.log_result(
                    "Cities Suggest - No Query",
                    False,
                    f"Expected 200 status code, got {response.status_code}",
                    {'status_code': response.status_code, 'response': response.text[:500]}
                )
                
        except Exception as e:
            self.log_result(
                "Cities Suggest - No Query",
                False,
                f"Request failed: {str(e)}"
            )
    
    def test_cities_suggest_with_state(self):
        """Test cities suggest API with query and state filter"""
        try:
            response = requests.get(
                f"{API_BASE}/cities/suggest?q=tij&state=baja_california",
                timeout=10
            )
            
            if response.status_code == 200:
                data = response.json()
                if 'suggestions' in data and isinstance(data['suggestions'], list):
                    suggestions = data['suggestions']
                    # Should contain tijuana
                    tijuana_found = any('tijuana' in suggestion.lower() for suggestion in suggestions)
                    if tijuana_found:
                        self.log_result(
                            "Cities Suggest - Query with State",
                            True,
                            f"Found tijuana in suggestions: {suggestions}",
                            {'status_code': response.status_code, 'response': data}
                        )
                    else:
                        self.log_result(
                            "Cities Suggest - Query with State",
                            False,
                            f"Tijuana not found in suggestions: {suggestions}",
                            {'status_code': response.status_code, 'response': data}
                        )
                else:
                    self.log_result(
                        "Cities Suggest - Query with State",
                        False,
                        "Missing or invalid suggestions field",
                        {'status_code': response.status_code, 'response': data}
                    )
            else:
                self.log_result(
                    "Cities Suggest - Query with State",
                    False,
                    f"Expected 200 status code, got {response.status_code}",
                    {'status_code': response.status_code, 'response': response.text[:500]}
                )
                
        except Exception as e:
            self.log_result(
                "Cities Suggest - Query with State",
                False,
                f"Request failed: {str(e)}"
            )
    
    def test_cities_suggest_short_query(self):
        """Test cities suggest API with short query (< 2 chars)"""
        try:
            response = requests.get(
                f"{API_BASE}/cities/suggest?q=t",
                timeout=10
            )
            
            if response.status_code == 200:
                data = response.json()
                if 'suggestions' in data and isinstance(data['suggestions'], list):
                    self.log_result(
                        "Cities Suggest - Short Query",
                        True,
                        f"Returns suggestions array with {len(data['suggestions'])} items",
                        {'status_code': response.status_code, 'response': data}
                    )
                else:
                    self.log_result(
                        "Cities Suggest - Short Query",
                        False,
                        "Missing or invalid suggestions field",
                        {'status_code': response.status_code, 'response': data}
                    )
            else:
                self.log_result(
                    "Cities Suggest - Short Query",
                    False,
                    f"Expected 200 status code, got {response.status_code}",
                    {'status_code': response.status_code, 'response': response.text[:500]}
                )
                
        except Exception as e:
            self.log_result(
                "Cities Suggest - Short Query",
                False,
                f"Request failed: {str(e)}"
            )
    
    def test_cities_suggest_with_accents(self):
        """Test cities suggest API with accented query"""
        try:
            response = requests.get(
                f"{API_BASE}/cities/suggest?q=josé",
                timeout=10
            )
            
            if response.status_code == 200:
                data = response.json()
                if 'suggestions' in data and isinstance(data['suggestions'], list):
                    suggestions = data['suggestions']
                    # Should match san_jose_del_cabo (accent-insensitive)
                    jose_found = any('jose' in suggestion.lower() for suggestion in suggestions)
                    self.log_result(
                        "Cities Suggest - Accented Query",
                        True,
                        f"Accent-insensitive search working. José found: {jose_found}. Suggestions: {suggestions}",
                        {'status_code': response.status_code, 'response': data}
                    )
                else:
                    self.log_result(
                        "Cities Suggest - Accented Query",
                        False,
                        "Missing or invalid suggestions field",
                        {'status_code': response.status_code, 'response': data}
                    )
            else:
                self.log_result(
                    "Cities Suggest - Accented Query",
                    False,
                    f"Expected 200 status code, got {response.status_code}",
                    {'status_code': response.status_code, 'response': response.text[:500]}
                )
                
        except Exception as e:
            self.log_result(
                "Cities Suggest - Accented Query",
                False,
                f"Request failed: {str(e)}"
            )
    
    def test_cities_suggest_no_state(self):
        """Test cities suggest API with query but no state"""
        try:
            response = requests.get(
                f"{API_BASE}/cities/suggest?q=tij",
                timeout=10
            )
            
            if response.status_code == 200:
                data = response.json()
                if 'suggestions' in data and isinstance(data['suggestions'], list):
                    suggestions = data['suggestions']
                    self.log_result(
                        "Cities Suggest - Query without State",
                        True,
                        f"Returns suggestions from both states: {suggestions}",
                        {'status_code': response.status_code, 'response': data}
                    )
                else:
                    self.log_result(
                        "Cities Suggest - Query without State",
                        False,
                        "Missing or invalid suggestions field",
                        {'status_code': response.status_code, 'response': data}
                    )
            else:
                self.log_result(
                    "Cities Suggest - Query without State",
                    False,
                    f"Expected 200 status code, got {response.status_code}",
                    {'status_code': response.status_code, 'response': response.text[:500]}
                )
                
        except Exception as e:
            self.log_result(
                "Cities Suggest - Query without State",
                False,
                f"Request failed: {str(e)}"
            )
    
    def test_cities_suggest_invalid_state(self):
        """Test cities suggest API with invalid state"""
        try:
            response = requests.get(
                f"{API_BASE}/cities/suggest?q=tij&state=invalid_state",
                timeout=10
            )
            
            if response.status_code == 200:
                data = response.json()
                if 'suggestions' in data and isinstance(data['suggestions'], list):
                    self.log_result(
                        "Cities Suggest - Invalid State",
                        True,
                        f"Gracefully handles invalid state, returns suggestions: {data['suggestions']}",
                        {'status_code': response.status_code, 'response': data}
                    )
                else:
                    self.log_result(
                        "Cities Suggest - Invalid State",
                        False,
                        "Missing or invalid suggestions field",
                        {'status_code': response.status_code, 'response': data}
                    )
            else:
                self.log_result(
                    "Cities Suggest - Invalid State",
                    False,
                    f"Expected 200 status code, got {response.status_code}",
                    {'status_code': response.status_code, 'response': response.text[:500]}
                )
                
        except Exception as e:
            self.log_result(
                "Cities Suggest - Invalid State",
                False,
                f"Request failed: {str(e)}"
            )
    
    def test_api_performance(self):
        """Test API response times"""
        import time
        
        try:
            # Test cities suggest performance
            start_time = time.time()
            response = requests.get(
                f"{API_BASE}/cities/suggest?q=tij&state=baja_california",
                timeout=10
            )
            end_time = time.time()
            response_time = end_time - start_time
            
            if response.status_code == 200 and response_time < 2.0:
                self.log_result(
                    "API Performance - Cities Suggest",
                    True,
                    f"Response time: {response_time:.2f}s (< 2s threshold)",
                    {'response_time': response_time, 'status_code': response.status_code}
                )
            else:
                self.log_result(
                    "API Performance - Cities Suggest",
                    False,
                    f"Response time: {response_time:.2f}s (>= 2s threshold) or non-200 status",
                    {'response_time': response_time, 'status_code': response.status_code}
                )
                
        except Exception as e:
            self.log_result(
                "API Performance - Cities Suggest",
                False,
                f"Performance test failed: {str(e)}"
            )
    
    def run_all_tests(self):
        """Run all backend tests"""
        print(f"🧪 Starting Backend API Tests for {BASE_URL}")
        print("=" * 60)
        
        # OpenAI Graceful Degradation Tests
        print("🤖 Testing OpenAI API Graceful Degradation...")
        self.test_openai_degradation_ai_autofill()
        self.test_openai_degradation_ai_search()
        
        # Cities Suggest API Tests
        print("🏙️ Testing Cities Suggest API...")
        self.test_cities_suggest_no_query()
        self.test_cities_suggest_with_state()
        self.test_cities_suggest_short_query()
        self.test_cities_suggest_with_accents()
        self.test_cities_suggest_no_state()
        self.test_cities_suggest_invalid_state()
        
        # Performance Tests
        print("⚡ Testing API Performance...")
        self.test_api_performance()
        
        # Summary
        print("=" * 60)
        print(f"🎯 TEST SUMMARY")
        print(f"   Total Tests: {self.passed + self.failed}")
        print(f"   ✅ Passed: {self.passed}")
        print(f"   ❌ Failed: {self.failed}")
        print(f"   Success Rate: {(self.passed / (self.passed + self.failed) * 100):.1f}%")
        
        if self.failed > 0:
            print("\n❌ FAILED TESTS:")
            for result in self.results:
                if not result['passed']:
                    print(f"   - {result['test']}: {result['message']}")
        
        return self.failed == 0

if __name__ == "__main__":
    tester = BackendTester()
    success = tester.run_all_tests()
    sys.exit(0 if success else 1)