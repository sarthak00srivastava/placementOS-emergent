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
        """Test dashboard endpoint including resumes_by_role (#7)"""
        print("\n=== TESTING DASHBOARD ===")
        success, response = self.run_test("Dashboard Data", "GET", "dashboard", 200)
        
        if success and 'resumes_by_role' in response:
            resumes_by_role = response['resumes_by_role']
            if isinstance(resumes_by_role, dict):
                print(f"   ✅ Dashboard returns resumes_by_role: {list(resumes_by_role.keys())}")
                for role, resumes in resumes_by_role.items():
                    print(f"   - {role}: {len(resumes)} resumes")
            else:
                print(f"   ❌ resumes_by_role is not a dict: {type(resumes_by_role)}")
        else:
            print("   ❌ Dashboard missing resumes_by_role field")
        
        return success

    def test_resume_flow(self):
        """Test resume endpoints including new role-based features"""
        print("\n=== TESTING RESUME FLOW ===")
        
        # Upload text resume with role_tag (#1)
        success, response = self.run_test(
            "Upload Text Resume with Role Tag",
            "POST",
            "resume/upload-text",
            200,
            data={
                "content": "John Doe\nSoftware Engineer\nExperience: 2 years Python, React", 
                "title": "SDE Resume v1",
                "role_tag": "SDE"
            }
        )
        
        if success:
            self.resume_id = response.get('id')
            if response.get('role_tag') == 'SDE':
                print("   ✅ Role tag correctly saved")
            else:
                print(f"   ❌ Role tag not saved: {response.get('role_tag')}")
        
        # Upload another resume with different role for testing grouping
        success2, response2 = self.run_test(
            "Upload PM Resume",
            "POST",
            "resume/upload-text",
            200,
            data={
                "content": "Jane Smith\nProduct Manager\nExperience: 2 years at Microsoft", 
                "title": "PM Resume v1",
                "role_tag": "PM"
            }
        )
        
        # Test GET /api/resume/by-role (#2)
        success3, by_role_response = self.run_test(
            "Get Resumes by Role",
            "GET",
            "resume/by-role",
            200
        )
        
        if success3 and isinstance(by_role_response, dict):
            if 'SDE' in by_role_response and 'PM' in by_role_response:
                print(f"   ✅ Resumes grouped by role: SDE({len(by_role_response['SDE'])}), PM({len(by_role_response['PM'])})")
            else:
                print(f"   ❌ Expected SDE and PM groups, got: {list(by_role_response.keys())}")
        
        # Test set default resume (#3)
        if self.resume_id:
            success4, default_response = self.run_test(
                "Set Default Resume",
                "PATCH",
                f"resume/{self.resume_id}/set-default",
                200
            )
            
            if success4 and default_response.get('is_default') == True:
                print("   ✅ Resume marked as default")
            
            # Test export PDF (#4)
            url = f"{self.base_url}/api/resume/{self.resume_id}/export-pdf"
            try:
                response = self.session.get(url)
                if response.status_code == 200 and 'DOCTYPE html' in response.text:
                    print("   ✅ Export PDF returns valid HTML")
                    self.tests_passed += 1
                else:
                    print(f"   ❌ Export PDF failed: {response.status_code}")
                self.tests_run += 1
            except Exception as e:
                print(f"   ❌ Export PDF error: {e}")
                self.tests_run += 1
        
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

    def test_skill_gap_flow(self):
        """Test skill gap analyzer endpoints"""
        print("\n=== TESTING SKILL GAP ANALYZER ===")
        
        if not self.resume_id:
            print("❌ No resume available for skill gap analysis")
            return False
        
        # Test skill gap analysis
        success, response = self.run_test(
            "Skill Gap Analysis",
            "POST",
            "skills/analyze",
            200,
            data={
                "resume_id": self.resume_id,
                "target_company": "Google",
                "target_role": "SDE",
                "model": "gpt-5.2"
            }
        )
        
        if success:
            analysis = response.get('analysis', {})
            print(f"   Match percentage: {analysis.get('match_percentage', 'N/A')}%")
            print(f"   Current skills: {len(analysis.get('current_skills', []))}")
            print(f"   Skill gaps: {len(analysis.get('skill_gaps', []))}")
            print(f"   Recommendations: {len(analysis.get('recommendations', []))}")
        
        # Test skill analysis history
        self.run_test("List Skill Analyses", "GET", "skills", 200)
        
        return success

    def test_resume_comparison(self):
        """Test resume comparison endpoint"""
        print("\n=== TESTING RESUME COMPARISON ===")
        
        if not self.resume_id:
            print("❌ No resume available for comparison")
            return False
        
        # Create a second resume for comparison
        success, response = self.run_test(
            "Upload Second Resume",
            "POST",
            "resume/upload-text",
            200,
            data={
                "content": "Jane Smith\nSenior Software Engineer\nExperience: 5 years Python, React, Node.js, AWS, Docker",
                "title": "Updated Resume"
            }
        )
        
        if success:
            resume2_id = response.get('id')
            print(f"   Created resume2: {resume2_id}")
            print(f"   Comparing with resume1: {self.resume_id}")
            
            # Analyze the second resume
            analyze_success, _ = self.run_test(
                "Analyze Second Resume",
                "POST",
                f"resume/{resume2_id}/analyze",
                200,
                data={"model": "gpt-5.2"}
            )
            
            if analyze_success:
                # Add a small delay to ensure analysis is complete
                import time
                time.sleep(2)
                
                # Test resume comparison
                success, comparison = self.run_test(
                    "Compare Resumes",
                    "GET",
                    f"resume/compare?id1={self.resume_id}&id2={resume2_id}",
                    200
                )
                
                if success:
                    print(f"   Score delta: {comparison.get('score_delta', 'N/A')}")
                    print(f"   New strengths: {len(comparison.get('new_strengths', []))}")
                    print(f"   Resolved weaknesses: {len(comparison.get('resolved_weaknesses', []))}")
                    print(f"   New weaknesses: {len(comparison.get('new_weaknesses', []))}")
                else:
                    print("❌ Resume comparison failed")
                    success = False
            
            # Clean up second resume
            self.run_test(f"Delete Second Resume", "DELETE", f"resume/{resume2_id}", 200)
        
        return success

    def test_resume_optimizer_flow(self):
        """Test CROE (Constraint-Based Resume Optimization Engine) endpoints"""
        print("\n=== TESTING RESUME OPTIMIZER (CROE) ===")
        
        if not self.resume_id:
            print("❌ No resume available for optimization")
            return False
        
        # Test parse sections endpoint
        success, response = self.run_test(
            "Parse Resume Sections",
            "POST",
            f"resume/{self.resume_id}/parse-sections",
            200,
            data={"model": "gpt-5.2"}
        )
        
        if success:
            sections = response.get('sections', [])
            total_lines = response.get('total_lines', 0)
            print(f"   Parsed {len(sections)} sections")
            print(f"   Total lines: {total_lines}")
            
            if sections:
                # Test optimize endpoint with parsed sections (#5 - creates NEW resume)
                optimize_success, optimize_response = self.run_test(
                    "Optimize Resume (Creates New Object)",
                    "POST",
                    f"resume/{self.resume_id}/optimize",
                    200,
                    data={
                        "sections": sections,
                        "total_lines": 45,
                        "target_role": "Senior SDE",
                        "role_tag": "SDE",
                        "jd_text": "Looking for experienced software engineer with Python and microservices",
                        "model": "gpt-5.2"
                    }
                )
                
                if optimize_success:
                    optimized = optimize_response.get('optimized', {})
                    new_resume_id = optimize_response.get('new_resume_id')
                    
                    print(f"   Optimization complete")
                    print(f"   Lines used: {optimized.get('total_lines_used', 'N/A')}")
                    print(f"   Sections optimized: {len(optimized.get('sections', []))}")
                    
                    if new_resume_id:
                        print(f"   ✅ NEW resume created: {new_resume_id}")
                    else:
                        print(f"   ❌ Optimization did not create new resume object")
                    
                    # Test optimization history endpoint
                    self.run_test(
                        "List Optimizations",
                        "GET",
                        f"resume/{self.resume_id}/optimizations",
                        200
                    )
                    
                    return True
                else:
                    print("❌ Resume optimization failed")
                    return False
            else:
                print("❌ No sections parsed")
                return False
        else:
            print("❌ Section parsing failed")
            return False

    def test_application_status_history(self):
        """Test application status history tracking"""
        print("\n=== TESTING APPLICATION STATUS HISTORY ===")
        
        if not self.app_id:
            print("❌ No application available for status history test")
            return False
        
        # Update application status multiple times to create history
        statuses = ["OA", "Interview", "Offer"]
        
        for status in statuses:
            success, response = self.run_test(
                f"Update Application Status to {status}",
                "PATCH",
                f"applications/{self.app_id}",
                200,
                data={"status": status}
            )
            
            if success:
                history = response.get('status_history', [])
                print(f"   Status history entries: {len(history)}")
                if history:
                    latest = history[-1]
                    print(f"   Latest: {latest.get('status')} on {latest.get('date', 'N/A')}")
        
        return success

    def test_jd_matching_flow(self):
        """Test JD matching endpoints"""
        print("\n=== TESTING JD MATCHING FLOW ===")
        
        if not self.resume_id:
            print("❌ No resume available for JD matching")
            return False
        
        # Test JD matching
        job_description = """
        Software Engineer - Full Stack
        
        We are looking for a talented Software Engineer to join our team.
        
        Requirements:
        - 2+ years of experience in Python, JavaScript
        - Experience with React, Node.js
        - Knowledge of databases (SQL, NoSQL)
        - Experience with cloud platforms (AWS, GCP)
        - Strong problem-solving skills
        - Bachelor's degree in Computer Science or related field
        
        Responsibilities:
        - Develop and maintain web applications
        - Collaborate with cross-functional teams
        - Write clean, maintainable code
        - Participate in code reviews
        """
        
        success, response = self.run_test(
            "JD Match Analysis",
            "POST",
            "jd/match",
            200,
            data={
                "resume_id": self.resume_id,
                "job_description": job_description,
                "model": "gpt-5.2"
            }
        )
        
        if success:
            analysis = response.get('analysis', {})
            print(f"   ATS Score: {analysis.get('ats_score', 'N/A')}")
            print(f"   Keyword matches: {len(analysis.get('keyword_matches', []))}")
            print(f"   Missing keywords: {len(analysis.get('missing_keywords', []))}")
            print(f"   Optimized bullets: {len(analysis.get('optimized_bullets', []))}")
            print(f"   Recommendation: {analysis.get('recommendation', 'N/A')}")
        
        # Test JD match history
        self.run_test("List JD Match History", "GET", "jd/history", 200)
        
        return success

    def test_resume_versions_flow(self):
        """Test resume versions endpoints"""
        print("\n=== TESTING RESUME VERSIONS FLOW ===")
        
        if not self.resume_id:
            print("❌ No resume available for version testing")
            return False
        
        # Create a resume version with metadata (#6)
        success, response = self.run_test(
            "Create Resume Version with Metadata",
            "POST",
            f"resume/{self.resume_id}/versions",
            200,
            data={
                "name": "Optimized for Google SDE",
                "content": "John Doe\nSoftware Engineer\nExperience: 2 years Python, React, AWS\nProjects: Built scalable web applications",
                "notes": "Optimized for Google SDE role with focus on scalability keywords",
                "role_tag": "SDE",
                "version_type": "user_edited",
                "is_default": True
            }
        )
        
        if success:
            version_id = response.get('id')
            version_num = response.get('version')
            role_tag = response.get('role_tag')
            version_type = response.get('version_type')
            is_default = response.get('is_default')
            
            print(f"   Created version {version_num}: {version_id}")
            
            # Verify metadata (#6)
            if role_tag == 'SDE' and version_type == 'user_edited' and is_default == True:
                print("   ✅ Version metadata correctly saved")
            else:
                print(f"   ❌ Version metadata incorrect: role_tag={role_tag}, type={version_type}, default={is_default}")
        
        # Create another version with system_generated type
        self.run_test(
            "Create System Generated Version",
            "POST",
            f"resume/{self.resume_id}/versions",
            200,
            data={
                "name": "System Optimized",
                "content": "John Doe\nSoftware Engineer\nExperience: 2 years Python, React, Azure\nProjects: Built enterprise applications",
                "notes": "System generated optimization",
                "role_tag": "SDE",
                "version_type": "system_generated",
                "is_default": False
            }
        )
        
        # List resume versions
        success, versions_response = self.run_test(
            "List Resume Versions",
            "GET",
            f"resume/{self.resume_id}/versions",
            200
        )
        
        if success:
            versions = versions_response if isinstance(versions_response, list) else []
            print(f"   Total versions: {len(versions)}")
            for version in versions:
                print(f"   - v{version.get('version')}: {version.get('name')} ({version.get('version_type')})")
        
        return success

    def test_recruiter_simulation_flow(self):
        """Test recruiter feedback simulation endpoints"""
        print("\n=== TESTING RECRUITER SIMULATION FLOW ===")
        
        if not self.resume_id:
            print("❌ No resume available for recruiter simulation")
            return False
        
        # Test recruiter review
        success, response = self.run_test(
            "Recruiter Review Simulation",
            "POST",
            f"resume/{self.resume_id}/recruiter-review",
            200,
            data={
                "target_company": "Google",
                "target_role": "SDE",
                "model": "gpt-5.2"
            }
        )
        
        if success:
            review = response.get('review', {})
            print(f"   Decision: {review.get('decision', 'N/A')}")
            print(f"   Confidence: {review.get('confidence', 'N/A')}%")
            print(f"   Screening time: {review.get('screening_time_seconds', 'N/A')}s")
            print(f"   Strengths: {len(review.get('strengths', []))}")
            print(f"   Concerns: {len(review.get('concerns', []))}")
            print(f"   Questions: {len(review.get('questions_for_candidate', []))}")
            print(f"   Would recommend to HM: {review.get('would_recommend_to_hiring_manager', 'N/A')}")
        
        # Test another review with different company
        self.run_test(
            "Recruiter Review for Microsoft",
            "POST",
            f"resume/{self.resume_id}/recruiter-review",
            200,
            data={
                "target_company": "Microsoft",
                "target_role": "Software Engineer",
                "model": "gpt-5.2"
            }
        )
        
        # Test recruiter reviews history
        success, history_response = self.run_test(
            "List Recruiter Reviews",
            "GET",
            "recruiter-reviews",
            200
        )
        
        if success:
            reviews = history_response if isinstance(history_response, list) else []
            print(f"   Total reviews: {len(reviews)}")
            for review in reviews:
                company = review.get('target_company', 'General')
                role = review.get('target_role', 'N/A')
                decision = review.get('review', {}).get('decision', 'N/A')
                print(f"   - {company} {role}: {decision}")
        
        return success

    def cleanup(self):
        """Clean up test data"""
        print("\n=== CLEANUP ===")
        
        # Delete test application
        if self.app_id:
            self.run_test(f"Delete Application", "DELETE", f"applications/{self.app_id}", 200)
        
        # Delete test company
        if self.company_id:
            self.run_test(f"Delete Company", "DELETE", f"companies/{self.company_id}", 200)
        
        # Delete test resume (after comparison test)
        if self.resume_id:
            self.run_test(f"Delete Resume", "DELETE", f"resume/{self.resume_id}", 200)
        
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
        tester.test_resume_optimizer_flow()  # Test new CROE endpoints
        tester.test_jd_matching_flow()  # Test new JD matching endpoints
        tester.test_resume_versions_flow()  # Test new resume versions endpoints
        tester.test_recruiter_simulation_flow()  # Test new recruiter simulation endpoints
        tester.test_applications_flow()
        tester.test_application_status_history()  # Test new status history feature
        tester.test_skill_gap_flow()  # Test new skill gap analyzer
        tester.test_resume_comparison()  # Test new resume comparison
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