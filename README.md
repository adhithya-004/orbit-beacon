**ORBIT BEACON** (view as raw format)
This project is a small order-tracking application. It has a frontend, an API, a worker, PostgreSQL and Redis.

The work in this repository was mainly to containerise the application, put Nginx in front of it, and set up a Jenkins pipeline to build and deploy it.

**ARCHITECTURE**
PIPELINE:

GitHub Push --> GitHub Webhook --> Reverse SSH Tunnel --> Jenkins (Local Docker) (Lint,Tests --> Gitleaks --> Build Images --> Trivy Scan --> GHCR --> SSH Deployment --> AWS EC2)

APPLICATION:

  BROWSER
    |
    v
  NGINX (Reverse Proxy)
    |
    ---------> FRONTEND
    |
    ---------> API
                |
   +------------+------------+
   |                         |
   v                         v
POSTGRESQL                  REDIS
                              ^
                              |
                           WORKER
Worker processes background order tasks.

Nginx is the entry point for web traffic. It serves the frontend and sends requests under /api to the API. The API uses PostgreSQL and Redis. The worker handles background tasks. PostgreSQL and Redis are not exposed to the internet.

**LEVEL 0 - INITIAL REVIEW**


1.Problem: SQL query used input directly when checking order status, Severity: High, Checked the API query code and changed it to a parameterised query.
2.Problem: Configuration was written directly in application code, Severity: High, Checked API and worker configuration and aoved configuration to environment variables and added dotenv support.
3.Problem: Environment files could accidentally be committed, Severity: High, Checked .gitignore and the environment files and added/used ignore rules for environment files. .env.example is kept as the sample file.
4.Problem: Worker ETA calculation had a calculation issue, Severity: Medium, Ran the worker test and fixed the issue and reran the tests.
5.Problem: Frontend file serving needed a path traversal check, Severity: High, Checked the file-serving code and tried an encoded traversal request . The request tested returned 403 Forbidden. This was only one test.
6.Problem: API health check needed to check its dependencies, Severity: High, Checked the API health endpoint and updated it to check PostgreSQL and Redis.
7.Problem: Worker keeps order history in memory, Severity: Medium; Read the worker code and left it as a known limitation. The array could grow if the worker runs for a long time.

The API and worker tests passed after the fixes. There were four tests in each service.

**LEVEL 1 - DOCKER AND NGINX**
**DOCKERFILES**
Separate Dockerfiles were added for the API, worker and frontend. Multi-stage builds are used where needed. The images use versioned base images, and the application processes run as a non-root user.

.dockerignore files keep local dependencies and other unnecessary files out of the Docker build context.

The Node.js images were changed to the Debian Trixie slim variant while working on the Trivy findings.

**DOCKER COMPOSE**
The docker-compose.yml file starts these services:

Frontend
API
Worker
PostgreSQL
Redis
Nginx

Health checks and depends_on conditions are used so that services wait for their dependencies to become healthy. Restart policies, named volumes and resource limits are also configured.

To run the application locally:

docker compose up --build -d
docker compose ps

To stop the services:

docker compose down

**NGINX**
Nginx is the only service exposed as the web entry point.

1./ serves the frontend.
2./api is forwarded to the API.
3.PostgreSQL and Redis are not exposed through public ports.

The Nginx configuration includes gzip, security headers, API rate limiting, caching for static files, server_tokens off and a custom error page.

**HEALTH AND VERSION ENDPOINTS**
The API health check tests the PostgreSQL and Redis connections. It does not just return success without checking them.

The endpoints used on the deployed application are:

/api/health
/api/version

The version endpoint returns the Git commit SHA, build time and GitHub username. Jenkins passes these values as Docker build arguments.

**IMAGE SIZES**
The image sizes recorded after the Docker changes were:

 API image: Size: 342 MB
Worker image: Size: 333 MB
Frontend image: Size: 326 MB

They can change when the base images or dependencies are updated

**LEVEL 2 - JENKINS PIPELINE**
**JENKINS SETUP**
Jenkins runs in a Docker container on my development machine. Its web interface is available locally on port 8081. Its data is stored in the Docker volume jenkins_home.

The Jenkins job is called orbit-beacon-pipeline. It gets the Jenkinsfile from the main branch.

I used a Declarative Pipeline because the stages run in a mostly fixed order and this format is easier for me to follow and maintain.

**PIPELINE STAGES**
1.**Checkout:** Gets the code from the GitHub repository.
2.**Lint:** Runs ESLint for the API, worker and frontend.
3.**Tests and frontend build:** Runs the tests for all three services and builds the frontend.
4.**Secret scan:** Gitleaks checks the repository for accidentally committed secrets.
5.**Build images:** Builds the API, worker and frontend images. Each image is tagged with the short commit SHA.
6.**Image scan:** Trivy scans the built images for known vulnerabilities.
7.**Push images:** Pushes the images to GitHub Container Registry (GHCR).
8.**Deploy:** Connects to the EC2 machine over SSH, pulls the images and updates the running services.
9.**Smoke test:** Checks /api/health and checks that /api/version reports the SHA being deployed.
10.**Rollback:** If deployment or the smoke test fails, the script attempts to restore the previous image tags.
11.**Cleanup:** Removes the Jenkins workspace after the run.

The pipeline also has a timeout, keeps a limited number of old builds and prevents two builds of the same job from running at the same time.

**GITHUB WEBHOOK**
A push to GitHub triggers the Jenkins job through a webhook. I tested this by pushing a commit and checking that Jenkins started a build without using the Build Now button.

Jenkins is running on my laptop, so I used a reverse SSH tunnel to make the webhook endpoint reachable from GitHub. The laptop and tunnel need to be running for this trigger to work.

**IMAGE TAGS AND GHCR**
The images are tagged using the short Git commit SHA. This makes it possible to identify which version of the code is running.

The pipeline deploys the SHA-tagged images instead of using latest. The latest tag can point to a different image later, so it is not reliable for identifying a particular deployment.

The images are stored in GitHub Container Registry. The GHCR token and EC2 SSH key are stored in Jenkins credentials rather than being written in the Jenkinsfile.

**TRIVY FINDINGS**
The initial Trivy scans found HIGH severity Debian operating-system vulnerabilities. Some of these did not have a fix available at the time.
The scan uses --ignore-unfixed.Findings without an available fix do not block the build. Fixable HIGH and CRITICAL findings still cause the scan to fail.
These remaining findings are a known limitation. They have not been fixed, and the images should be scanned again when updated packages become available.

**LEVEL 3 - CLOUD DEPLOYMENT**
**EC2 DEPLOYMENT**
The application is running on an AWS EC2 Ubuntu machine. Docker and Docker Compose are installed on the machine. Jenkins deploys the images from GHCR and starts the services using Docker Compose.

Public website:

https://orbit-beacon-nitt.duckdns.org

Nginx handles the incoming requests. HTTP is redirected to HTTPS, and HTTPS uses a Let's Encrypt certificate.

**L3.4 - FIREWALL AND SSH**
The EC2 security group allows:

- Port 80 for HTTP.
- Port 443 for HTTPS.
- Port 22 for SSH, restricted to my IP address.

SSH is not open to every IP address. Key-based authentication is used to connect to the VM.

There is also a custom TCP rule for port 8082. This is used by the reverse SSH tunnel so GitHub can reach the Jenkins webhook. It is an additional public port in the current setup and should be restricted or removed when the webhook setup is changed.

**L3.5 - PUSH TO DEPLOY**
Pushing to the configured GitHub branch triggers Jenkins. Jenkins then runs the pipeline, builds and scans the images, pushes them to GHCR and deploys them to EC2 over SSH.

**L3.3 - ZERO-DOWNTIME DEPLOYMENT**
Blue-green deployment was not implemented. The current deployment updates the services and recreates Nginx. This can cause a short interruption.

**L3.6 - FAILURE ANALYSIS**
These are the expected outcomes based on the current setup. The scenarios below have not all been deliberately triggered and tested.

1.GHCR is unavailable during deployment; Expected behaviour: Jenkins cannot pull the new images, so the deployment should fail before replacing the running version.; Current limitation: A registry outage has not been deliberately simulated.
2.EC2 machine reboots; Expected behaviour: Docker and the Compose restart policies should bring the containers back up when the machine starts.; Current limitation: A reboot recovery test has not been recorded.
3.A container crashes; Expected behaviour: Its restart policy should attempt to start it again. Health checks can help identify unhealthy services.; Current limitation: Restarting a container will not fix an application bug. A controlled crash test has not been recorded.

**DEPLOYMENT EVIDENCE**

The screenshots below provide evidence of the CI/CD pipeline, image publishing and scanning, EC2 deployment, and the running application. They are stored in `docs/evidence/` in the repository.

**1. Jenkins pipeline**

![Jenkins pipeline](docs/evidence/Jenkins-pipeline.png)

**2. Secret scan**

![Secret scan](docs/evidence/secret-scan.png)

**3. Container image vulnerability scan**

![Image vulnerability scan](docs/evidence/img-vulnerability-scan.png)

**4. Images published to GitHub Container Registry**

![GHCR images](docs/evidence/GHCR-images.png)

**5. Deployment to EC2**

![EC2 deployment](docs/evidence/deploying-to-ec2.png)

**6. Version endpoint**

![Version endpoint](docs/evidence/version-endpoint.png)

**7. Live website**

![Live website](docs/evidence/website.png)

**DECISIONS**
Docker Compose; Reason: It starts the application and its dependencies together.
Nginx; Reason: It provides one entry point for the frontend and API.
Private PostgreSQL and Redis; Reason: These services are only needed by the application and should not be publicly accessible.
Multi-stage Docker builds; Reason: Build dependencies do not need to be included in the final runtime image.
GHCR; Reason: It stores the images and works with the GitHub-based pipeline.
SHA image tags; Reason: They identify the exact code revision used to build an image.
Declarative Jenkins pipeline; Reason: The stages are easier to read and follow in this format.
 Gitleaks; Reason: It checks the repository for accidentally committed secrets.
Trivy; Reason: It checks the built images for known vulnerabilities.
Jenkins credentials; Reason: Tokens and SSH keys should not be stored in the repository.
SSH deployment; Reason: Jenkins can update the EC2 machine without manual deployment commands.
Health check and rollback; Reason: The deployment is checked after updating. If the checks fail, the script attempts to restore the previous image tags.


**SETUP**
**REQUIREMENTS**
Git
Docker Engine
Docker Compose plugin
Node.js and npm, if running tests outside Docker

**RUN LOCALLY**
Clone the repository:

git clone https://github.com/adhithya-004/orbit-beacon.git
cd orbit-beacon

Build and start the application:

docker compose up --build -d

Check the containers:

docker compose ps

Open the application at:

http://localhost:8080

Check the API:

curl -i http://localhost:8080/api/health
curl -i http://localhost:8080/api/version

**RUN TESTS**
For the API:

cd services/api
npm ci
npm test
npm run lint

The same test and lint commands can be run from the worker and frontend directories. The frontend also has a build command:

npm run build

**PRODUCTION DEPLOYMENT**
Production deployment is handled by Jenkins. It checks out the repository, builds and scans the images, pushes them to GHCR and deploys them to EC2.

Production environment variables are stored on the EC2 machine in a git-ignored .env.production file. Secret values are not included in this README.

**THINGS NOT COMPLETED**
Blue-green deployment and zero-downtime proof (L3.3).
Some Debian vulnerabilities found by Trivy had no available fix.
The webhook currently uses a public custom port for the reverse SSH tunnel.
The registry outage, EC2 reboot and container crash scenarios have not all been tested as failure drills.
Terraform and Ansible were not used.
The worker's in-memory order history could grow over time.
Recreating Nginx during deployment may cause a short interruption.
More integration and browser tests would improve test coverage.


