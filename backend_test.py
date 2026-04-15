import requests
import sys
import json
from datetime import datetime

class PlaceOSAPITester:
    def __init__(self, base_url="https://ai-workspace-104.preview.emergentagent.com"):
        self.base_url = base_url
        self.session = requests.Session()
        self.session.headers.update({'Content-Type': 'application/json'})
        self.tests_run = 0
        self.tests_passed = 0
        self.user_id = None
        self.resume_id = None
        self.app_id = None
        self.company_id = None

    def run_test(self, name, method, endpoint, expected_status, data=None, files=None):
        """Run a single API test"""
        url = f"{self.base_url}/api/{endpoint}"
        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        
        try:
            if method == 'GET':
                response = self.session.get(url)
            elif method == 'POST':
                if files:
                    response = self.session.post(url, files=files)
                else:
                    response = self.session.post(url, json=data)
            elif method == 'PATCH':
                response = self.session.patch(url, json=data)
            elif method == 'DELETE':
                response = self.session.delete(url)

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                print(f"✅ Passed - Status: {response.status_code}")
                try:
                    return True, response.json() if response.content else {}
                except:
                    return True, {}
            else:
                print(f"❌ Failed - Expected {expected_status}, got {response.status_code}")
                try:
                    print(f"   Response: {response.json()}")
                except:
                    print(f"   Response: {response.text}")
                return False, {}

        except Exception as e:
            print(f"❌ Failed - Error: {str(e)}")
            return False, {}

    def test_auth_flow(self):
        """Test authentication endpoints"""
        print("\n=== TESTING AUTH FLOW ===")
        
        # Test login with admin credentials
        success, response = self.run_test(
            "Admin Login",
            "POST",
            "auth/login",
            200,
            data={"email": "admin@example.com", "password": "admin123"}
        )
        
        if success:
            self.user_id = response.get('user_id')
            print(f"   Logged in as: {response.get('name')} ({response.get('email')})")
        
        # Test /auth/me
        self.run_test("Get Current User", "GET", "auth/me", 200)
        
        return success

    def test_dashboard(self):
        """Test dashboard endpoint"""
        print("\n=== TESTING DASHBOARD ===")
        return self.run_test("Dashboard Data", "GET", "dashboard", 200)

    def test_resume_flow(self):
        """Test resume endpoints"""
        print("\n=== TESTING RESUME FLOW ===")
        
        # Upload text resume
        success, response = self.run_test(
            "Upload Text Resume",
            "POST",
            "resume/upload-text",
            200,
            data={"content": "John Doe\nSoftware Engineer\nExperience: 2 years Python, React", "title": "Test Resume"}
        )
        
        if success:
            self.resume_id = response.get('id')
        
        # List resumes
        self.run_test("List Resumes", "GET", "resume", 200)
        
        # Get specific resume
        if self.resume_id:
            self.run_test(f"Get Resume {self.resume_id}", "GET", f"resume/{self.resume_id}", 200)
            
            # Analyze resume
            self.run_test(
                "Analyze Resume",
                "POST",
                f"resume/{self.resume_id}/analyze",
                200,
                data={"model": "gpt-5.2"}
            )
        
        return success

    def test_applications_flow(self):
        """Test application tracker endpoints"""
        print("\n=== TESTING APPLICATIONS FLOW ===")
        
        # Create application
        success, response = self.run_test(
            "Create Application",
            "POST",
            "applications",
            200,
            data={
                "company": "Google",
                "role": "SDE Intern",
                "status": "Applied",
                "date_applied": "2024-01-15",
                "notes": "Applied through campus portal"
            }
        )
        
        if success:
            self.app_id = response.get('id')
        
        # List applications
        self.run_test("List Applications", "GET", "applications", 200)
        
        # Update application
        if self.app_id:
            self.run_test(
                "Update Application",
                "PATCH",
                f"applications/{self.app_id}",
                200,
                data={"status": "Interview"}
            )
        
        return success

    def test_companies_flow(self):
        """Test company prep endpoints"""
        print("\n=== TESTING COMPANIES FLOW ===")
        
        # List companies (should include seeded ones)
        success, response = self.run_test("List Companies", "GET", "companies", 200)
        
        if success:
            companies = response if isinstance(response, list) else []
            print(f"   Found {len(companies)} companies")
            seeded_companies = [c for c in companies if c.get('is_admin_seeded')]
            print(f"   Seeded companies: {len(seeded_companies)}")
        
        # Create custom company
        success, response = self.run_test(
            "Create Custom Company",
            "POST",
            "companies",
            200,
            data={
                "name": "Test Company",
                "role_types": ["SDE", "Analyst"],
                "prep_material": "Focus on DSA and system design",
                "difficulty": "Medium"
            }
        )
        
        if success:
            self.company_id = response.get('id')
        
        return success

    def test_profile_flow(self):
        """Test profile endpoints"""
        print("\n=== TESTING PROFILE FLOW ===")
        
        # Get profile
        success, response = self.run_test("Get Profile", "GET", "profile", 200)
        
        # Update profile
        self.run_test(
            "Update Profile",
            "PATCH",
            "profile",
            200,
            data={
                "name": "Admin User Updated",
                "college": "Test University",
                "branch": "CSE",
                "year": "4th",
                "cgpa": 8.5
            }
        )
        
        return success

    def test_models_endpoint(self):
        """Test models list endpoint"""
        print("\n=== TESTING MODELS ENDPOINT ===")
        success, response = self.run_test("List Models", "GET", "models", 200)
        
        if success:
            models = response if isinstance(response, list) else []
            print(f"   Available models: {len(models)}")
            for model in models:
                print(f"   - {model.get('label')} ({model.get('provider')})")
        
        return success

    def cleanup(self):
        """Clean up test data"""
        print("\n=== CLEANUP ===")
        
        # Delete test resume
        if self.resume_id:
            self.run_test(f"Delete Resume", "DELETE", f"resume/{self.resume_id}", 200)
        
        # Delete test application
        if self.app_id:
            self.run_test(f"Delete Application", "DELETE", f"applications/{self.app_id}", 200)
        
        # Delete test company
        if self.company_id:
            self.run_test(f"Delete Company", "DELETE", f"companies/{self.company_id}", 200)
        
        # Logout
        self.run_test("Logout", "POST", "auth/logout", 200)

def main():
    print("🚀 Starting PlaceOS API Tests")
    print("=" * 50)
    
    tester = PlaceOSAPITester()
    
    try:
        # Run all tests
        if not tester.test_auth_flow():
            print("❌ Auth flow failed, stopping tests")
            return 1
        
        tester.test_dashboard()
        tester.test_models_endpoint()
        tester.test_resume_flow()
        tester.test_applications_flow()
        tester.test_companies_flow()
        tester.test_profile_flow()
        
        # Cleanup
        tester.cleanup()
        
    except Exception as e:
        print(f"❌ Test suite failed with error: {e}")
        return 1
    
    # Print results
    print("\n" + "=" * 50)
    print(f"📊 Tests completed: {tester.tests_passed}/{tester.tests_run}")
    success_rate = (tester.tests_passed / tester.tests_run * 100) if tester.tests_run > 0 else 0
    print(f"📈 Success rate: {success_rate:.1f}%")
    
    return 0 if tester.tests_passed == tester.tests_run else 1

if __name__ == "__main__":
    sys.exit(main())