pipeline {
    agent any

    tools {
        nodejs 'NodeJS 22'
    }

    
    stages {
        stage('Checkout') {
            steps {
                checkout scm
            }
        }
	
	stage('Lint') {
             steps {
                dir('services/api') {
                    sh 'npm ci'
                    sh 'npm run lint'
                }
                dir('services/worker') {
                    sh 'npm ci'
                    sh 'npm run lint'
                }
                dir('services/frontend') {
                    sh 'npm ci'
                    sh 'npm run lint'
                }
             }
         }

        stage('API Tests') {
            steps {
                dir('services/api') {
                    sh 'npm ci'
                    sh 'npm test'
                }
            }
        }

        stage('Worker Tests') {
            steps {
                dir('services/worker') {
                    sh 'npm ci'
                    sh 'npm test'
                }
            }
        }

        stage('Frontend Build and Tests') {
            steps {
                dir('services/frontend') {
                    sh 'npm ci'
		    sh 'npm test'
                    sh 'npm run build'		    
                }
            }
        }
        
	stage('Secret Scan') {
             steps {
                  sh '''
                     curl -sSfL \
                      https://github.com/gitleaks/gitleaks/releases/download/v8.24.2/gitleaks_8.24.2_linux_x64.tar.gz \
                      -o /tmp/gitleaks.tar.gz

                     tar -xzf /tmp/gitleaks.tar.gz -C /tmp gitleaks

                     /tmp/gitleaks git . --redact --verbose --no-banner
                 '''
                    }
         }

         
        stage('Build Docker Images') {
              steps {
                  script {
                      env.SHORT_SHA = env.GIT_COMMIT.take(7)
                  }

                  sh '''
                      docker build -t orbit-beacon-api:${SHORT_SHA} \
                      -f services/api/Dockerfile services/api

                      docker build -t orbit-beacon-worker:${SHORT_SHA} \
                      -f services/worker/Dockerfile services/worker

                      docker build -t orbit-beacon-frontend:${SHORT_SHA} \
                      -f services/frontend/Dockerfile services/frontend
                   '''
               }
         }

	stage('Image Vulnerability Scan') {
	    steps {
	        sh '''
	            docker run --rm \
	                -v /var/run/docker.sock:/var/run/docker.sock \
	                -v trivy-cache:/root/.cache/ \
	                aquasec/trivy:0.77.0 image \
	                --exit-code 1 \
	                --severity HIGH,CRITICAL \
			--ignore-unfixed \
	                orbit-beacon-api:${SHORT_SHA}

	            docker run --rm \
	                -v /var/run/docker.sock:/var/run/docker.sock \
	                -v trivy-cache:/root/.cache/ \
	                aquasec/trivy:0.77.0 image \
	                --exit-code 1 \
	                --severity HIGH,CRITICAL \
			--ignore-unfixed \
	                orbit-beacon-worker:${SHORT_SHA}

	            docker run --rm \
	                -v /var/run/docker.sock:/var/run/docker.sock \
	                -v trivy-cache:/root/.cache/ \
	                aquasec/trivy:0.77.0 image \
	                --exit-code 1 \
	                --severity HIGH,CRITICAL \
			--ignore-unfixed \
	                orbit-beacon-frontend:${SHORT_SHA}
	        '''
	    }
	}

    }
}
