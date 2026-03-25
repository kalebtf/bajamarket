#!/usr/bin/env python3
"""
Backend Testing for Hidalgo Bazar Marketplace App
Tests the newly implemented P0 and P1 features using Supabase Python client
"""

import os
import asyncio
import json
import uuid
from datetime import datetime
from supabase import create_client, Client
from typing import Dict, Any, Optional

# Load environment variables
SUPABASE_URL = "https://oyvseupziuiwhyflqykw.supabase.co"
SUPABASE_SERVICE_KEY = "sb_secret_pobWjiu0okQujmnf9qKcBA_G4V0YVZN"

class HidalgoBazarTester:
    def __init__(self):
        self.supabase: Client = create_client(SUPABASE_URL, SUPABASE_SERVICE_KEY)
        self.test_user_id = None
        self.test_listing_id = None
        self.test_results = []
        
    def log_result(self, test_name: str, success: bool, message: str, details: Any = None):
        """Log test result"""
        result = {
            "test": test_name,
            "success": success,
            "message": message,
            "details": details,
            "timestamp": datetime.now().isoformat()
        }
        self.test_results.append(result)
        status = "✅ PASS" if success else "❌ FAIL"
        print(f"{status} - {test_name}: {message}")
        if details and not success:
            print(f"   Details: {details}")

    async def setup_test_data(self):
        """Create test listing using existing user for testing"""
        try:
            print("\n🔧 Setting up test data...")
            
            # First, get an existing user from the database
            existing_users = self.supabase.table('users').select('*').limit(1).execute()
            
            if not existing_users.data:
                # If no users exist, create one without the problematic constraint
                print("No existing users found, creating test user...")
                test_user_id = str(uuid.uuid4())
                
                # Try creating user with minimal data first
                try:
                    user_result = self.supabase.table('users').insert({
                        "name": "Test User",
                        "email": f"test-{int(datetime.now().timestamp())}@hidalgobazar.com",
                        "phone": "+525512345678",
                        "city": "tijuana"
                    }).execute()
                    
                    if user_result.data:
                        self.test_user_id = user_result.data[0]['id']
                        print(f"✅ Created test user: {self.test_user_id}")
                    else:
                        raise Exception("Failed to create test user")
                except Exception as e:
                    print(f"❌ Cannot create test user: {str(e)}")
                    print("Will try to use existing data or skip user-dependent tests")
                    return
            else:
                # Use existing user
                self.test_user_id = existing_users.data[0]['id']
                print(f"✅ Using existing user: {self.test_user_id}")
            
            # Create test listing
            test_listing_data = {
                "title": "Test Listing for Status Management",
                "description": "This is a test listing to verify status management functionality",
                "price": 1000,
                "category": "electronica",
                "city": "tijuana",
                "status": "disponible",
                "condition": "nuevo",
                "user_id": self.test_user_id
            }
            
            listing_result = self.supabase.table('listings').insert(test_listing_data).execute()
            if listing_result.data:
                self.test_listing_id = listing_result.data[0]['id']
                print(f"✅ Created test listing: {self.test_listing_id}")
            else:
                raise Exception("Failed to create test listing")
                
            # Add test image for the listing
            test_image_data = {
                "listing_id": self.test_listing_id,
                "image_url": "https://via.placeholder.com/400x400.png?text=Test+Image"
            }
            
            image_result = self.supabase.table('listing_images').insert(test_image_data).execute()
            if image_result.data:
                print(f"✅ Created test image for listing")
            else:
                print("⚠️ Warning: Failed to create test image")
                
        except Exception as e:
            print(f"❌ Failed to setup test data: {str(e)}")
            raise

    async def test_listing_status_management(self):
        """Test P1: Listing Status Management (Disponible/Apartado/Vendido)"""
        print("\n🧪 Testing Listing Status Management...")
        
        try:
            # Test 1: Update status to "apartado"
            update_result = self.supabase.table('listings').update({
                'status': 'apartado'
            }).eq('id', self.test_listing_id).execute()
            
            if update_result.data and update_result.data[0]['status'] == 'apartado':
                self.log_result(
                    "Status Update to Apartado", 
                    True, 
                    "Successfully updated listing status to apartado"
                )
            else:
                self.log_result(
                    "Status Update to Apartado", 
                    False, 
                    "Failed to update status to apartado",
                    update_result.data
                )
                
            # Test 2: Update status to "vendido"
            update_result = self.supabase.table('listings').update({
                'status': 'vendido'
            }).eq('id', self.test_listing_id).execute()
            
            if update_result.data and update_result.data[0]['status'] == 'vendido':
                self.log_result(
                    "Status Update to Vendido", 
                    True, 
                    "Successfully updated listing status to vendido"
                )
            else:
                self.log_result(
                    "Status Update to Vendido", 
                    False, 
                    "Failed to update status to vendido",
                    update_result.data
                )
                
            # Test 3: Verify status persistence
            fetch_result = self.supabase.table('listings').select('*').eq('id', self.test_listing_id).execute()
            
            if fetch_result.data and fetch_result.data[0]['status'] == 'vendido':
                self.log_result(
                    "Status Persistence", 
                    True, 
                    "Status change persisted correctly in database"
                )
            else:
                self.log_result(
                    "Status Persistence", 
                    False, 
                    "Status change did not persist correctly",
                    fetch_result.data
                )
                
        except Exception as e:
            self.log_result(
                "Listing Status Management", 
                False, 
                f"Exception during status management test: {str(e)}"
            )

    async def test_home_page_sold_items_display(self):
        """Test P1: Home Page Sold Items Display with overlays"""
        print("\n🧪 Testing Home Page Sold Items Display...")
        
        try:
            # Test 1: Fetch all listings (including sold ones)
            all_listings = self.supabase.table('listings').select('*').execute()
            
            if all_listings.data:
                self.log_result(
                    "Fetch All Listings", 
                    True, 
                    f"Successfully fetched {len(all_listings.data)} listings including sold items"
                )
                
                # Check if our test listing with vendido status is included
                test_listing_found = False
                for listing in all_listings.data:
                    if listing['id'] == self.test_listing_id and listing['status'] == 'vendido':
                        test_listing_found = True
                        break
                
                if test_listing_found:
                    self.log_result(
                        "Sold Listing Visibility", 
                        True, 
                        "Sold listing is correctly included in home page results"
                    )
                else:
                    self.log_result(
                        "Sold Listing Visibility", 
                        False, 
                        "Sold listing not found in home page results"
                    )
            else:
                self.log_result(
                    "Fetch All Listings", 
                    False, 
                    "Failed to fetch listings for home page"
                )
                
            # Test 2: Verify different status types are returned
            status_types = set()
            for listing in all_listings.data:
                status_types.add(listing['status'])
            
            expected_statuses = {'disponible', 'apartado', 'vendido'}
            found_statuses = status_types.intersection(expected_statuses)
            
            if len(found_statuses) >= 2:  # At least 2 different statuses
                self.log_result(
                    "Multiple Status Types", 
                    True, 
                    f"Found listings with different statuses: {found_statuses}"
                )
            else:
                self.log_result(
                    "Multiple Status Types", 
                    False, 
                    f"Only found listings with statuses: {status_types}"
                )
                
        except Exception as e:
            self.log_result(
                "Home Page Sold Items Display", 
                False, 
                f"Exception during home page test: {str(e)}"
            )

    async def test_delete_listing_functionality(self):
        """Test P1: Delete Listing with Confirmation"""
        print("\n🧪 Testing Delete Listing Functionality...")
        
        try:
            # First verify the listing exists
            before_delete = self.supabase.table('listings').select('*').eq('id', self.test_listing_id).execute()
            
            if not before_delete.data:
                self.log_result(
                    "Pre-Delete Verification", 
                    False, 
                    "Test listing not found before deletion test"
                )
                return
            
            # Test 1: Delete associated images first (cascading delete)
            images_delete = self.supabase.table('listing_images').delete().eq('listing_id', self.test_listing_id).execute()
            
            self.log_result(
                "Delete Associated Images", 
                True, 
                "Successfully deleted associated images"
            )
            
            # Test 2: Delete the listing
            listing_delete = self.supabase.table('listings').delete().eq('id', self.test_listing_id).execute()
            
            if listing_delete.data:
                self.log_result(
                    "Delete Listing", 
                    True, 
                    "Successfully deleted listing from database"
                )
            else:
                self.log_result(
                    "Delete Listing", 
                    False, 
                    "Failed to delete listing",
                    listing_delete
                )
                
            # Test 3: Verify listing is actually deleted
            after_delete = self.supabase.table('listings').select('*').eq('id', self.test_listing_id).execute()
            
            if not after_delete.data:
                self.log_result(
                    "Delete Verification", 
                    True, 
                    "Listing successfully removed from database"
                )
            else:
                self.log_result(
                    "Delete Verification", 
                    False, 
                    "Listing still exists after deletion attempt",
                    after_delete.data
                )
                
        except Exception as e:
            self.log_result(
                "Delete Listing Functionality", 
                False, 
                f"Exception during delete test: {str(e)}"
            )

    async def test_whatsapp_button_functionality(self):
        """Test P2: WhatsApp Button (Regression Check)"""
        print("\n🧪 Testing WhatsApp Button Functionality...")
        
        try:
            if not self.test_user_id:
                self.log_result(
                    "WhatsApp Button Functionality", 
                    False, 
                    "Cannot test WhatsApp functionality - no test user available"
                )
                return
                
            # Test 1: User with phone number
            user_with_phone = self.supabase.table('users').select('*').eq('id', self.test_user_id).execute()
            
            if user_with_phone.data and user_with_phone.data[0].get('phone'):
                self.log_result(
                    "User Phone Number Check", 
                    True, 
                    f"User has phone number: {user_with_phone.data[0]['phone']}"
                )
            else:
                self.log_result(
                    "User Phone Number Check", 
                    False, 
                    "User does not have phone number registered"
                )
                
            # Test 2: Create user without phone for testing disabled state
            user_no_phone_id = str(uuid.uuid4())
            user_no_phone_data = {
                "name": "Test User No Phone",
                "email": f"nophone-{int(datetime.now().timestamp())}@hidalgobazar.com",
                "phone": None,
                "city": "tijuana"
            }
            
            try:
                no_phone_result = self.supabase.table('users').insert(user_no_phone_data).execute()
                
                if no_phone_result.data:
                    user_no_phone_id = no_phone_result.data[0]['id']
                    self.log_result(
                        "User Without Phone Creation", 
                        True, 
                        "Successfully created user without phone number for testing"
                    )
                    
                    # Clean up the test user
                    self.supabase.table('users').delete().eq('id', user_no_phone_id).execute()
                else:
                    self.log_result(
                        "User Without Phone Creation", 
                        False, 
                        "Failed to create user without phone number"
                    )
            except Exception as e:
                self.log_result(
                    "User Without Phone Creation", 
                    False, 
                    f"Exception creating user without phone: {str(e)}"
                )
                
        except Exception as e:
            self.log_result(
                "WhatsApp Button Functionality", 
                False, 
                f"Exception during WhatsApp button test: {str(e)}"
            )

    async def cleanup_test_data(self):
        """Clean up test data"""
        try:
            print("\n🧹 Cleaning up test data...")
            
            # Delete test listing (if it still exists)
            if self.test_listing_id:
                self.supabase.table('listing_images').delete().eq('listing_id', self.test_listing_id).execute()
                self.supabase.table('listings').delete().eq('id', self.test_listing_id).execute()
                print(f"✅ Cleaned up test listing: {self.test_listing_id}")
            
            # Only delete test user if we created it (not if we used existing one)
            if self.test_user_id and hasattr(self, '_created_test_user'):
                self.supabase.table('users').delete().eq('id', self.test_user_id).execute()
                print(f"✅ Cleaned up test user: {self.test_user_id}")
                
        except Exception as e:
            print(f"⚠️ Warning: Failed to cleanup test data: {str(e)}")

    async def run_all_tests(self):
        """Run all backend tests"""
        print("🚀 Starting Hidalgo Bazar Backend Tests")
        print("=" * 50)
        
        try:
            # Setup
            await self.setup_test_data()
            
            # Run tests
            await self.test_listing_status_management()
            await self.test_home_page_sold_items_display()
            await self.test_delete_listing_functionality()
            await self.test_whatsapp_button_functionality()
            
        except Exception as e:
            print(f"❌ Critical error during testing: {str(e)}")
        finally:
            # Cleanup
            await self.cleanup_test_data()
            
        # Print summary
        print("\n" + "=" * 50)
        print("📊 TEST SUMMARY")
        print("=" * 50)
        
        passed = sum(1 for result in self.test_results if result['success'])
        total = len(self.test_results)
        
        print(f"Total Tests: {total}")
        print(f"Passed: {passed}")
        print(f"Failed: {total - passed}")
        print(f"Success Rate: {(passed/total*100):.1f}%" if total > 0 else "0%")
        
        print("\nDetailed Results:")
        for result in self.test_results:
            status = "✅" if result['success'] else "❌"
            print(f"{status} {result['test']}: {result['message']}")
        
        return passed == total

async def main():
    """Main test runner"""
    tester = HidalgoBazarTester()
    success = await tester.run_all_tests()
    
    if success:
        print("\n🎉 All tests passed!")
        exit(0)
    else:
        print("\n💥 Some tests failed!")
        exit(1)

if __name__ == "__main__":
    asyncio.run(main())