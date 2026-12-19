pipeline {
    agent any
 
   options {
        timeout(time: 30, unit: 'MINUTES')
        buildDiscarder(logRotator(numToKeepStr: '10'))
        disableConcurrentBuilds()
    }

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
                      BUILD_TIME="$(date -u +%Y-%m-%dT%H:%M:%SZ)"

		      docker build \
		            --build-arg GIT_COMMIT="${GIT_COMMIT}" \
			    --build-arg BUILD_TIME="${BUILD_TIME}" \
			    --build-arg GITHUB_USERNAME="adhithya-004" \
			    -t orbit-beacon-api:${SHORT_SHA} \
			    -f services/api/Dockerfile services/api

                      docker build --pull --no-cache -t orbit-beacon-worker:${SHORT_SHA} \
                      -f services/worker/Dockerfile services/worker

                      docker build --pull --no-cache -t orbit-beacon-frontend:${SHORT_SHA} \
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

		stage('Push Images to GHCR') {
		    steps {
		        script {
		            withCredentials([usernamePassword(
		                credentialsId: 'ghcr-credentials',
		                usernameVariable: 'GHCR_USER',
		                passwordVariable: 'GHCR_TOKEN'
		            )]) {
		                sh '''
		                    echo "$GHCR_TOKEN" | docker login ghcr.io \
		                        -u "$GHCR_USER" --password-stdin

		                    docker tag orbit-beacon-api:${SHORT_SHA} \
		                        ghcr.io/adhithya-004/orbit-beacon-api:${SHORT_SHA}

		                    docker tag orbit-beacon-worker:${SHORT_SHA} \
		                        ghcr.io/adhithya-004/orbit-beacon-worker:${SHORT_SHA}

		                    docker tag orbit-beacon-frontend:${SHORT_SHA} \
		                        ghcr.io/adhithya-004/orbit-beacon-frontend:${SHORT_SHA}

		                    docker push ghcr.io/adhithya-004/orbit-beacon-api:${SHORT_SHA}
		                    docker push ghcr.io/adhithya-004/orbit-beacon-worker:${SHORT_SHA}
		                    docker push ghcr.io/adhithya-004/orbit-beacon-frontend:${SHORT_SHA}

		                    docker logout ghcr.io
		                '''
		            }
		        }
		    }
		}

		stage('Deploy to EC2') {
		    steps {
		        withCredentials([
		            file(credentialsId: 'ec2-ssh-key-file', variable: 'SSH_KEY'),
		            usernamePassword(
		                credentialsId: 'ghcr-credentials',
		                usernameVariable: 'GHCR_USER',
		                passwordVariable: 'GHCR_TOKEN'
		            )
		        ]) {
		            sh '''
		                set -e
		                chmod 600 "$SSH_KEY"

		                printf '%s' "$GHCR_TOKEN" | ssh -i "$SSH_KEY" \
		                    -o StrictHostKeyChecking=no \
		                    ubuntu@3.25.154.201 \
		                    "docker login ghcr.io -u '$GHCR_USER' --password-stdin &&
		                    cd ~/orbit-beacon &&
		                    docker pull ghcr.io/adhithya-004/orbit-beacon-api:${SHORT_SHA} &&
		                    docker pull ghcr.io/adhithya-004/orbit-beacon-worker:${SHORT_SHA} &&
		                    docker pull ghcr.io/adhithya-004/orbit-beacon-frontend:${SHORT_SHA} &&
		                    docker tag beacon-api:compose beacon-api:rollback &&
		                    docker tag beacon-worker:compose beacon-worker:rollback &&
		                    docker tag beacon-frontend:compose beacon-frontend:rollback &&
		                    docker tag ghcr.io/adhithya-004/orbit-beacon-api:${SHORT_SHA} beacon-api:compose &&
		                    docker tag ghcr.io/adhithya-004/orbit-beacon-worker:${SHORT_SHA} beacon-worker:compose &&
		                    docker tag ghcr.io/adhithya-004/orbit-beacon-frontend:${SHORT_SHA} beacon-frontend:compose &&
		                    
				    
				    export GIT_COMMIT="${SHORT_SHA}"
				    export BUILD_TIME=deployment
				    export GITHUB_USERNAME=adhithya-004

				    if docker compose --env-file services/api/.env.production up -d --no-build --no-deps api worker frontend nginx &&
				       docker compose --env-file services/api/.env.production up -d --no-build --no-deps --force-recreate nginx &&
				       sleep 8 &&
				       curl -fsS --retry 10 --retry-all-errors --retry-delay 3 --retry-max-time 60 http://localhost:8080/api/health &&
				       curl -fsS --retry 10 --retry-all-errors --retry-delay 3 --retry-max-time 60 http://localhost:8080/api/version | grep -Fq "${SHORT_SHA}"
				    then
				        echo "Deployment and smoke tests successful."
				    else
				        echo "Smoke test or deployment failed. Rolling back..."
				        docker tag beacon-api:rollback beacon-api:compose &&
				        docker tag beacon-worker:rollback beacon-worker:compose &&
				        docker tag beacon-frontend:rollback beacon-frontend:compose &&
				        docker compose --env-file services/api/.env.production up -d --no-build --no-deps api worker frontend nginx &&
				        docker compose --env-file services/api/.env.production up -d --no-build --no-deps --force-recreate nginx &&
				        echo "Rollback completed."
				        exit 1 
		                    fi &&
		                    docker logout ghcr.io"
		            '''
		        }
		    }
		}

             }
		    post {
		        always {
		            deleteDir()
		        }
		    }

}
